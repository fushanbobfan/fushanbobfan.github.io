import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allGive, bestLean, bestReach, bricksFor, middles, reachOf, seams, weakest } from '../src/stack.js';

const near = (a, b, slack = 1e-9) => assert.ok(Math.abs(a - b) < slack, `${a} is not ${b}`);

test('steps add up from the table to the top', () => {
  assert.deepEqual(middles([0.25, 0.5]), [0.25, 0]);
  near(reachOf([0.25, 0.5]), 0.75);
  // The furthest brick need not be the top one.
  near(reachOf([-0.5, 0.25]), 0.25);
});

test('one brick may stick out by half and no more', () => {
  assert.equal(weakest([0.5]), -1);
  assert.equal(weakest([0.51]), 0);
});

test('the best lean puts the weight above every seam exactly over an edge', () => {
  for (const bricks of [1, 2, 5, 12, 20]) {
    const steps = bestLean(bricks);
    assert.equal(weakest(steps), -1);
    for (const { spare, weight, to } of seams(steps)) {
      near(spare, 0);
      near(weight, to);
    }
    near(reachOf(steps), bestReach(bricks));
  }
});

test('its reach is half the harmonic numbers', () => {
  near(bestReach(1), 1 / 2);
  near(bestReach(3), 11 / 12);
  near(bestReach(4), 25 / 24);
});

test('a hair more brings it down', () => {
  assert.ok(weakest(bestLean(8, 1.001)) >= 0);
  assert.equal(weakest(bestLean(8, 0.999)), -1);
});

test('no random stack that stands reaches further', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let standing = 0;
  for (let i = 0; i < 20000; i += 1) {
    const steps = Array.from({ length: 4 }, () => random() * 1.2 - 0.6);
    if (weakest(steps) >= 0) continue;
    standing += 1;
    assert.ok(reachOf(steps) <= bestReach(4) + 1e-9);
  }
  assert.ok(standing > 500);
});

test('a stack can also tip backwards, or miss the brick below', () => {
  assert.equal(weakest([-0.6, 0]), 0);
  assert.equal(weakest([1.2, 0]), 0);
});

test('the seam furthest over its edge is the one that gives way', () => {
  assert.equal(weakest([0.1, 0.1, 0.6]), 2);
  assert.equal(weakest([0.7, 0.1, 0]), 0);
});

test('a lean past the limit gives at every seam alike, whatever the rounding', () => {
  for (const share of [1.01, 1.02, 1.03, 1.05]) {
    for (const bricks of [1, 5, 20]) {
      assert.equal(weakest(bestLean(bricks, share)), bricks - 1);
      assert.ok(allGive(bestLean(bricks, share)));
    }
  }
  assert.ok(!allGive([0.6, 0]));
});

test('each further brick length costs over seven times the bricks', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(bricksFor), [4, 31, 227, 1674, 12367]);
  // Added up one by one, from the smallest.
  const bricks = bricksFor(7);
  const reach = (count) => { let sum = 0; for (let k = count; k; k -= 1) sum += 1 / (2 * k); return sum; };
  assert.ok(reach(bricks) > 7 && reach(bricks - 1) <= 7);
  assert.equal(bricksFor(10), 272400600);
});
