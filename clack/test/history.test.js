import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeHistory, resetHistory, record, recentShares } from '../src/history.js';

test('samples are taken once per interval and as shares of the starting energy', () => {
  const h = makeHistory(2, 0.1, 1);
  resetHistory(h, 4);
  assert.ok(record(h, 0, [4, 0]));
  assert.ok(!record(h, 0.05, [4, 0]));
  assert.ok(record(h, 0.13, [1, 2]));
  assert.ok(!record(h, 0.19, [1, 2]));
  assert.ok(record(h, 0.2, [0, 3]));
  assert.deepEqual(h.times, [0, 0.13, 0.2]);
  assert.deepEqual([...h.shares[1]], [0.25, 0.5]);
});

test('only the last span of time is kept, however often samples come', () => {
  const h = makeHistory(1, 0.1, 1);
  resetHistory(h, 1);
  for (let k = 0; k <= 30; k++) record(h, k * 0.1 + 1e-9, [1]);
  assert.equal(h.times.length, 11);
  assert.ok(Math.abs(h.times[0] - 2) < 1e-6);
  // Thirty frames a second against a 20 ms interval.
  const slow = makeHistory(1, 0.02, 30);
  resetHistory(slow, 1);
  for (let k = 0; k <= 70 * 30; k++) record(slow, k / 30, [1]);
  const span = slow.times[slow.times.length - 1] - slow.times[0];
  assert.ok(span <= 30 && span > 29.9, String(span));
});

test('nothing is recorded before a starting energy is known', () => {
  const h = makeHistory(1);
  assert.ok(!record(h, 0, [1]));
  resetHistory(h, 2);
  assert.ok(record(h, 0, [1]));
  resetHistory(h, 2);
  assert.equal(h.times.length, 0);
});

test('recent shares average the last window', () => {
  const h = makeHistory(2, 0.5, 10);
  resetHistory(h, 1);
  record(h, 0, [1, 0]);
  record(h, 0.5, [1, 0]);
  record(h, 1, [0, 1]);
  record(h, 1.5, [0, 1]);
  assert.deepEqual([...recentShares(h, 0.6)], [0, 1]);
  assert.deepEqual([...recentShares(h, 10)], [0.5, 0.5]);
  assert.deepEqual([...recentShares(makeHistory(2))], [0, 0]);
});
