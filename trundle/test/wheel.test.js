import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, TURN, WHEELS, radiusAt, rimLengths, sample, wheelOf } from '../src/wheel.js';

const near = (a, b, slack, note) => assert.ok(Math.abs(a - b) <= slack, `${note ?? ''} ${a} is not ${b}`);

test('every wheel has the rim of a round wheel of radius 1', () => {
  for (const key of Object.keys(WHEELS)) {
    const wheel = wheelOf(key);
    near(rimLengths(wheel)[N], TURN, 1e-9, key);
    assert.ok(wheel.every((r) => r > 0.2), key);
  }
});

test('a square has its corners an eighth of a turn from the middles of its sides', () => {
  const square = wheelOf('square');
  near(square[0], TURN / 8, 1e-9);
  near(square[N / 8] / square[0], Math.SQRT2, 1e-9);
  near(Math.max(...square), square[N / 8], 1e-12);
});

test('an ellipse about a focus keeps the sum of the distances to both foci', () => {
  const ellipse = wheelOf('focus');
  const near0 = ellipse[0];
  const far = ellipse[N / 2];
  for (let i = 0; i < N; i += 37) {
    const angle = (i * TURN) / N;
    const [x, y] = [ellipse[i] * Math.cos(angle), ellipse[i] * Math.sin(angle)];
    near(ellipse[i] + Math.hypot(x + far - near0, y), near0 + far, 1e-9);
  }
});

test('the axle of the off-centre wheel sits inside a true circle', () => {
  const wheel = wheelOf('offset');
  const middle = (wheel[0] - wheel[N / 2]) / 2;
  const radius = (wheel[0] + wheel[N / 2]) / 2;
  for (let i = 0; i < N; i += 41) {
    const angle = (i * TURN) / N;
    near(Math.hypot(wheel[i] * Math.cos(angle) - middle, wheel[i] * Math.sin(angle)), radius, 1e-9);
  }
});

test('a radius between two samples is read off the line joining them, across the seam too', () => {
  const ramp = sample((a) => 1 + a);
  near(radiusAt(ramp, 1), 2, 1e-9);
  near(radiusAt(ramp, 1 - TURN), 2, 1e-9);
  near(radiusAt(ramp, -TURN / N / 2), (ramp[0] + ramp[N - 1]) / 2, 1e-9);
});
