import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomStream, riderStream, LONGEST_RIDE, MEAN_RIDE } from '../src/riders.js';

const take = (next, n) => Array.from({ length: n }, next);

test('random numbers repeat for a seed, differ between seeds and stay in [0, 1)', () => {
  const a = take(randomStream(5), 1000);
  assert.deepEqual(a, take(randomStream(5), 1000));
  assert.notDeepEqual(a, take(randomStream(6), 1000));
  assert.ok(a.every((x) => x >= 0 && x < 1));
});

test('random riders come at the asked rate, with the spread of a Poisson stream', () => {
  const rate = 1 / 50;
  const riders = take(riderStream({ rate, from: 100, seed: 3 }), 20000);
  const gaps = riders.map((r, i) => r.at - (i ? riders[i - 1].at : 100));
  const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  const sd = Math.sqrt(gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length);
  assert.ok(gaps.every((g) => g >= 0));
  assert.ok(Math.abs(mean - 50) < 1.5, `${mean}`);
  assert.ok(Math.abs(sd / mean - 1) < 0.03, `${sd / mean}`);
});

test('rides run from one stop to the longest, evenly', () => {
  const riders = take(riderStream({ rate: 1, from: 0, seed: 8 }), 12000);
  const counts = Array(LONGEST_RIDE + 1).fill(0);
  for (const r of riders) counts[r.ride]++;
  assert.equal(counts[0], 0);
  for (let k = 1; k <= LONGEST_RIDE; k++) assert.ok(Math.abs(counts[k] / 2000 - 1) < 0.1, `${k}: ${counts[k]}`);
  assert.ok(Math.abs(riders.reduce((s, r) => s + r.ride, 0) / riders.length - MEAN_RIDE) < 0.05);
});

test('clockwork riders come at equal steps, starting half a step in', () => {
  const riders = take(riderStream({ rate: 0.02, from: -30, seed: 1, clockwork: true }), 13);
  riders.forEach((r, i) => assert.ok(Math.abs(r.at - (-30 + 25 + 50 * i)) < 1e-9));
  assert.deepEqual(riders.slice(0, 7).map((r) => r.ride), [1, 2, 3, 4, 5, 6, 1]);
});
