import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pitch } from '../src/flight.js';
import { SWING, atDistance, curveAt, gapCurve, lateShare } from '../src/late.js';

const close = (a, b, tol) => Math.abs(a - b) <= tol;
const fastball = pitch({ mph: 95, rpm: 2300, clock: 12, efficiency: 0.9 });

test('atDistance finds the ball where it reaches a distance and holds at the ends', () => {
  const s = fastball.ghost.samples;
  assert.deepEqual(atDistance(fastball.ghost, -1), s[0].p);
  assert.deepEqual(atDistance(fastball.ghost, 99), fastball.ghost.end.p);
  const x = (s[50].p[0] + s[51].p[0]) / 2;
  const p = atDistance(fastball.ghost, x);
  assert.ok(close(p[0], x, 1e-12));
  assert.ok(close(p[2], (s[50].p[2] + s[51].p[2]) / 2, 1e-6));
});

test('the gap starts at zero, only grows, and ends at the break measured at the plate', () => {
  const curve = gapCurve(fastball);
  assert.equal(curve[0].gap, 0);
  for (let i = 1; i < curve.length; i++) assert.ok(curve[i].gap >= curve[i - 1].gap - 1e-12);
  assert.ok(close(curve.at(-1).gap, Math.hypot(fastball.up, fastball.right), 1e-9));
});

test('on a fastball the gap grows roughly with the square of the time', () => {
  const curve = gapCurve(fastball);
  const T = curve.at(-1).t;
  const ratio = curveAt(curve, T / 2, 'gap') / curve.at(-1).gap;
  assert.ok(ratio > 0.2 && ratio < 0.3, String(ratio));
});

test('more than half of a fastball\'s break comes in the last swing-length of its flight', () => {
  const late = lateShare(fastball);
  assert.ok(close(late.start, fastball.time - SWING, 1e-12));
  assert.ok(late.share > 0.55 && late.share < 0.7, String(late.share));
  assert.ok(late.distanceLeft > 5 && late.distanceLeft < 6.5, String(late.distanceLeft));
  assert.ok(close(late.total - late.before, late.share * late.total, 1e-12));
});

test('a pitch with no spin has no gap and no late share', () => {
  const none = pitch({ mph: 85, rpm: 0, clock: 12, efficiency: 1 });
  const late = lateShare(none);
  assert.equal(late.total, 0);
  assert.equal(late.share, 0);
});

test('a window longer than the flight covers the whole break', () => {
  const late = lateShare(fastball, 5);
  assert.equal(late.start, 0);
  assert.ok(close(late.share, 1, 1e-12));
});

test('on a pitch of gyro spin alone the gap opens later than a steady push would', () => {
  const gyro = pitch({ mph: 85, rpm: 2400, clock: 12, efficiency: 0 });
  const curve = gapCurve(gyro);
  const ratio = curveAt(curve, curve.at(-1).t / 2, 'gap') / curve.at(-1).gap;
  assert.ok(ratio < 0.2, String(ratio));
});
