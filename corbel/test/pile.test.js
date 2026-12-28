import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PILES, REACH, ROWS, furthest, land, rowNear, shift, spare } from '../src/pile.js';
import { THICK } from '../src/fall.js';
import { carry } from '../src/balance.js';
import { bestReach } from '../src/stack.js';

test('a brick let go comes down onto the first thing below it', () => {
  assert.deepEqual(land([], -1, 5), { x: -1, row: 0 });
  assert.deepEqual(land([{ x: -1, row: 0 }], -0.5, 5), { x: -0.5, row: 1 });
  assert.deepEqual(land([{ x: -1, row: 0 }], 0, 1), { x: 0, row: 0 });
});

test('it makes room for itself beside a neighbour, or goes on top', () => {
  assert.deepEqual(land([{ x: -1, row: 0 }], -0.2, 0), { x: 0, row: 0 });
  assert.deepEqual(land([{ x: -1, row: 0 }], -1.1, 0), { x: -1.1, row: 1 });
  // A gap too narrow for a brick is no place for one.
  assert.deepEqual(land([{ x: -1.8, row: 0 }, { x: 0, row: 0 }], -0.9, 0), { x: -0.9, row: 1 });
});

test('bricks never overlap and never leave the picture', () => {
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i += 1) {
    const bricks = [];
    for (let k = 0; k < 14; k += 1) {
      const spot = land(bricks, random() * 7 - 3.2, Math.floor(random() * ROWS));
      if (spot) bricks.push(spot);
    }
    bricks.forEach((a, k) => {
      assert.ok(a.row >= 0 && a.row < ROWS && a.x >= REACH.least && a.x <= REACH.most);
      for (const b of bricks.slice(k + 1)) assert.ok(a.row !== b.row || Math.abs(a.x - b.x) > 1 - 1e-8);
      if (a.row) assert.ok(bricks.some((b) => b.row === a.row - 1 && Math.abs(a.x - b.x) < 1));
    });
  }
});

test('a full column leaves no place', () => {
  const column = Array.from({ length: ROWS }, (_, row) => ({ x: -1, row }));
  assert.equal(land(column, -1, 0), null);
});

test('up and down go to the next place that is free', () => {
  const others = [{ x: 0, row: 0 }, { x: -0.5, row: 1 }];
  assert.deepEqual(shift(others, { x: -1, row: 0 }, 1), { x: -1, row: 2 });
  assert.deepEqual(shift(others, { x: -1, row: 2 }, -1), { x: -1, row: 0 });
  assert.deepEqual(shift(others, { x: 0.1, row: 2 }, -1), { x: 0.5, row: 1 });
  assert.equal(shift(others, { x: -1, row: 0 }, -1), null);
  assert.equal(shift(others, { x: -2.2, row: 0 }, 1), null);
});

test('a new brick goes on the table while there is room', () => {
  const bricks = [];
  for (let k = 0; k < 16; k += 1) bricks.push(spare(bricks));
  assert.equal(bricks.filter(({ row }) => row === 0).length, 2);
  assert.ok(carry(bricks).stands && furthest(bricks) === 0);
});

test('a new brick never topples a pile that stood', () => {
  let seed = 8;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let tried = 0;
  while (tried < 200) {
    const bricks = [];
    while (bricks.length < 7) bricks.push(land(bricks, random() * 2.6 - 2.4, Math.floor(random() * 4)));
    if (!carry(bricks).stands) continue;
    tried += 1;
    const spot = spare(bricks);
    if (spot) assert.ok(carry([...bricks, spot]).stands);
  }
});

test('a brick taken out of the picture lands at its rim', () => {
  assert.deepEqual(land([], 4.4, 0), { x: REACH.most, row: 0 });
  assert.deepEqual(land([], -9, 0), { x: REACH.least, row: 0 });
});

test('heights name the row they are nearest to', () => {
  assert.equal(rowNear(0.5 * THICK), 0);
  assert.equal(rowNear(2.9 * THICK), 2);
  assert.equal(rowNear(-3), 0);
  assert.equal(rowNear(99), ROWS - 1);
});

test('the piles to start from stand, and reach past any single file', () => {
  for (const [key, reach] of [['two', 1], ['four', (15 - 4 * Math.SQRT2) / 8], ['five', 1.304555], ['diamond', 2]]) {
    const { bricks } = PILES[key];
    assert.ok(carry(bricks).stands, key);
    assert.ok(Math.abs(furthest(bricks) - reach) < 1e-6);
    assert.ok(reach > bestReach(bricks.length));
    // They are as far out as they go: a thousandth more and they fall.
    assert.ok(!carry(bricks.map(({ x, row }) => ({ x: x + 0.001, row }))).stands);
  }
  const triangle = PILES.triangle.bricks;
  assert.ok(!carry(triangle).stands);
  assert.ok(carry([...triangle, { x: -1.4, row: 3 }, { x: -1.4, row: 4 }]).stands);
});
