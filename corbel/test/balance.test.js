import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carry, contacts } from '../src/balance.js';
import { bestLean, middles, seams } from '../src/stack.js';

const pile = (...rows) => rows.flatMap((xs, row) => xs.map((x) => ({ x, row })));
const single = (steps) => middles(steps).map((x, k) => ({ x, row: steps.length - 1 - k }));
let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('bricks rest where they share a stretch, and the drop holds nothing', () => {
  const found = contacts(pile([-0.25], [-0.75, 0.25]));
  assert.deepEqual(found.map(({ over, under, from, to }) => [over, under, from, to]), [
    [0, -1, -0.75, 0], [1, 0, -0.75, -0.25], [2, 0, -0.25, 0.25],
  ]);
  assert.equal(contacts(pile([0.6])).length, 0);
  // Side by side is not on top of, and a corner on a corner is no rest.
  assert.equal(contacts(pile([-2], [-1])).length, 1);
});

test('with one brick to a row it agrees with the centre of mass', () => {
  let [up, down] = [0, 0];
  for (let i = 0; i < 1500; i += 1) {
    const steps = Array.from({ length: 1 + Math.floor(random() * 6) }, () => random() * 1.2 - 0.6);
    const spare = Math.min(...seams(steps).map((seam) => seam.spare));
    if (Math.abs(spare) < 1e-3) continue;
    assert.equal(carry(single(steps)).stands, spare > 0, `${steps}`);
    if (spare > 0) up += 1; else down += 1;
  }
  assert.ok(up > 200 && down > 200);
});

test('stacks on a knife edge still stand, and fall a hair further out', () => {
  for (const bricks of [1, 3, 8, 14]) {
    assert.ok(carry(single(bestLean(bricks))).stands);
    assert.ok(!carry(single(bestLean(bricks, 1.002))).stands);
  }
  assert.ok(carry(pile([0], [-0.5, 0.5])).stands);
  assert.ok(!carry(pile([0.002], [-0.498, 0.502])).stands);
});

test('the pushes carry every brick', () => {
  const bricks = pile([-0.2], [-0.8, 0.2], [-0.4]);
  const { pushes, stands } = carry(bricks);
  assert.ok(stands);
  bricks.forEach(({ x }, i) => {
    let [force, turn] = [0, 0];
    for (const { over, under, at, size } of pushes) {
      assert.ok(size >= 0);
      if (over === i) { force += size; turn += size * (at - x); }
      if (under === i) { force -= size; turn -= size * (at - x); }
    }
    assert.ok(Math.abs(force - 1) < 1e-5 && Math.abs(turn) < 1e-5);
  });
  const table = pushes.filter(({ under }) => under < 0).reduce((sum, { size }) => sum + size, 0);
  assert.ok(Math.abs(table - 4) < 1e-5);
});

test('an upside-down triangle of three rows bursts, though its middle is over the table', () => {
  assert.ok(carry(pile([-2], [-2.5, -1.5])).stands);
  const three = carry(pile([-2], [-2.5, -1.5], [-3, -2, -1]));
  assert.ok(!three.stands);
  assert.ok(three.lacks.some((lack) => lack > 0.01));
  // Weight on its shoulders holds it.
  assert.ok(carry(pile([-2], [-2.5, -1.5], [-2])).stands);
});

test('mirrored piles away from the edge share the load alike', () => {
  const { pushes } = carry(pile([-3], [-3.5, -2.5], [-3]));
  const mirror = (at) => pushes.filter((push) => Math.abs(push.at - at) < 1e-9).reduce((sum, { size }) => sum + size, 0);
  assert.ok(Math.abs(mirror(-3.5) - mirror(-2.5)) < 1e-4);
});

test('bigger piles are weighed quickly', () => {
  const rows = Array.from({ length: 10 }, (_, row) => [-3 - (row % 2) / 2, -2 - (row % 2) / 2]);
  const start = performance.now();
  for (let i = 0; i < 20; i += 1) assert.ok(carry(pile(...rows)).stands);
  assert.ok((performance.now() - start) / 20 < 60);
});
