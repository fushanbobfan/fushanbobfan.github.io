import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, pitch } from '../src/flight.js';
import { EYE, catcherProjection, linear, positionAt } from '../src/draw.js';

test('linear maps one interval onto another', () => {
  const f = linear(0, 16.8, 40, 624);
  assert.equal(f(0), 40);
  assert.equal(f(16.8), 624);
});

test('positionAt follows the flight and holds at either end', () => {
  const p = pitch({ mph: 90, rpm: 2000, clock: 3, efficiency: 1 });
  const s = p.real.samples;
  assert.deepEqual(positionAt(p.real, -1), s[0].p);
  assert.deepEqual(positionAt(p.real, 99), p.real.end.p);
  const mid = positionAt(p.real, (s[100].t + s[101].t) / 2);
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(mid[i] - (s[100].p[i] + s[101].p[i]) / 2) < 1e-12);
});

test('the catcher sees the middle of the plate straight ahead and nearer things bigger', () => {
  const project = catcherProjection(380, 380);
  const [x, y] = project([FIELD.plateDistance, 0, EYE.height]);
  assert.equal(x, 190);
  assert.ok(Math.abs(y - 380 * 0.42) < 1e-9);
  const right = project([FIELD.plateDistance, 0.2, EYE.height]);
  assert.ok(right[0] > x, "the catcher's right is to the right of the picture");
  const near = project([FIELD.plateDistance, 0, 1]);
  const far = project([0, 0, 1]);
  assert.ok(near[2] > far[2] && near[1] < y, 'nearer is larger, higher is up');
});
