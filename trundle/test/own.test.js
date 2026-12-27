import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, TURN, wheelOf } from '../src/wheel.js';
import { LONGEST, SHORTEST, SPOKES, drag, rimThrough, spokesOf } from '../src/own.js';

const round = Array(SPOKES).fill(1);

test('the rim goes through the end of every spoke and stays within the limits', () => {
  const spokes = round.map((_, k) => (k % 2 ? SHORTEST : LONGEST));
  const wheel = rimThrough(spokes);
  spokes.forEach((r, k) => assert.ok(Math.abs(wheel[(k * N) / SPOKES] - r) < 1e-6));
  assert.ok(wheel.every((r) => r >= SHORTEST && r <= LONGEST));
  // No jump anywhere, the seam included.
  wheel.forEach((r, i) => assert.ok(Math.abs(r - wheel[(i + 1) % N]) < 0.06));
});

test('a smooth wheel survives being turned into spokes', () => {
  const ellipse = wheelOf('focus');
  const copy = rimThrough(spokesOf(ellipse));
  ellipse.forEach((r, i) => assert.ok(Math.abs(r - copy[i]) < 0.02, `${i}: ${r} ${copy[i]}`));
});

test('a drag moves every spoke it passes, across the seam and the short way round', () => {
  const each = TURN / SPOKES;
  const next = drag(round, { angle: -2 * each, radius: 1.2 }, { angle: 2 * each, radius: 1.6 });
  assert.deepEqual(next.slice(0, 4), [1.4, 1.5, 1.6, 1]);
  assert.deepEqual(next.slice(-3), [1, 1.2, 1.3]);
  assert.deepEqual(round, Array(SPOKES).fill(1));
});

test('a drag through the axle or off the picture stops at the limits', () => {
  assert.equal(drag(round, { angle: 1, radius: 0 }, { angle: 1, radius: 0 })[Math.round(1 / (TURN / SPOKES))], SHORTEST);
  assert.equal(drag(round, { angle: 1, radius: 9 }, { angle: 1, radius: 9 })[Math.round(1 / (TURN / SPOKES))], LONGEST);
});

test('a wheel too long for the bench keeps its proportions', () => {
  const long = rimThrough(round.map((_, k) => (k === 0 ? LONGEST : 0.5))).map((r) => r * 1.15);
  const spokes = spokesOf(long);
  assert.equal(spokes[0], LONGEST);
  assert.equal(spokes[12], 0.5);
});
