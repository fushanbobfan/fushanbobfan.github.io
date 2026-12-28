import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DROP, THICK, advance, release, settled, touching } from '../src/fall.js';
import { bestLean, middles, weakest } from '../src/stack.js';
import { heights, land } from '../src/pile.js';
import { carry } from '../src/balance.js';

const placed = (steps) => middles(steps).map((x, k, xs) => ({ x, y: (xs.length - k - 0.5) * THICK }));
const drop = (steps, seconds) => {
  const world = release(placed(steps));
  for (let t = 0; t < seconds && !settled(world); t += 1 / 60) advance(world, 1 / 60);
  return world;
};
const corners = ({ x, y, angle, halfWidth, halfHeight }) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => ({
  x: x + i * halfWidth * Math.cos(angle) - j * halfHeight * Math.sin(angle),
  y: y + i * halfWidth * Math.sin(angle) + j * halfHeight * Math.cos(angle),
}));

test('boxes that touch share two points, and boxes apart share none', () => {
  const at = (x, y, angle = 0) => ({ x, y, angle, halfWidth: 0.5, halfHeight: 0.1 });
  const flat = touching(at(0, 0), at(0.3, 0.199));
  assert.deepEqual(flat.map((p) => Math.round(p.x * 1000) / 1000).sort(), [-0.2, 0.5]);
  for (const { nx, ny, depth } of flat) {
    assert.ok(Math.abs(nx) < 1e-9 && Math.abs(ny - 1) < 1e-9);
    assert.ok(Math.abs(depth - 0.001) < 1e-9);
  }
  assert.equal(touching(at(0, 0), at(0, 0.25)).length, 0);
  // Standing on a corner there is one point.
  assert.equal(touching(at(0, 0), at(0, 0.44, 0.7)).length, 1);
});

test('a stack that balances stays put', () => {
  for (const steps of [[0, 0, 0, 0, 0], bestLean(6, 0.9), [-0.3, 0.2, 0.1]]) {
    const start = placed(steps);
    drop(steps, 4).bodies.forEach((body, k) => {
      assert.ok(Math.hypot(body.x - start[k].x, body.y - start[k].y) < 0.02, `brick ${k} moved`);
      assert.ok(Math.abs(body.angle) < 0.02);
    });
  }
});

test('a stack that does not balance comes down', () => {
  for (const steps of [[0.6], [0.6, 0, 0], bestLean(8, 1.05), [0, 0, 0.55], [-0.6, 0.1]]) {
    assert.ok(weakest(steps) >= 0);
    const world = drop(steps, 12);
    assert.ok(settled(world));
    // A brick may come down only one row and lie aslant on the brick below.
    assert.ok(world.bodies.some(({ angle }) => Math.abs(angle) > 0.3), 'nothing fell');
  }
});

test('nothing falls through the floor or the table', () => {
  for (const steps of [bestLean(16, 1.05), [0.7, 0.7, 0.7, 0.7]]) {
    for (const body of drop(steps, 12).bodies) {
      for (const { x, y } of corners(body)) {
        assert.ok(y > -DROP - 0.02);
        assert.ok(x > -0.02 || y > -0.02);
      }
    }
  }
});

test('a falling brick speeds up as it should', () => {
  const world = release([{ x: 3, y: 1 }]);
  advance(world, 0.3);
  assert.ok(Math.abs(world.bodies[0].y - (1 - 14 * 0.09 / 2)) < 0.02);
});

test('a pile that nothing can hold does not hang on by friction', () => {
  let seed = 21;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const piles = [[{ x: 0.011, row: 0 }, { x: -0.66273864, row: 1 }, { x: 0.66789322, row: 1 }, { x: -0.02660108, row: 2 }]];
  while (piles.length < 40) {
    const bricks = [];
    while (bricks.length < 6) bricks.push(land(bricks, random() * 2 - 1.6, Math.floor(random() * 4)));
    const { stands, lacks } = carry(bricks);
    if (!stands && Math.max(...lacks) > 1e-3) piles.push(bricks);
  }
  for (const bricks of piles) {
    const before = heights(bricks);
    const world = release(before);
    for (let t = 0; t < 15 && !settled(world); t += 1 / 60) advance(world, 1 / 60);
    const moved = Math.max(...world.bodies.map((body, i) => Math.hypot(body.x - before[i].x, body.y - before[i].y)));
    assert.ok(moved > 0.05, `${JSON.stringify(bricks)} moved ${moved}`);
  }
});
