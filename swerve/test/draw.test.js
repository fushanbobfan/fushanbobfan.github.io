import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, pitch } from '../src/flight.js';
import { EYE, catcherProjection, linear, positionAt, profileRange } from '../src/draw.js';

test('linear maps one interval onto another', () => {
  const f = linear(0, 16, 40, 624);
  assert.equal(f(0), 40);
  assert.equal(f(16), 624);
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

test('the views widen so an extreme pitch stays in the picture', () => {
  const p = pitch({ mph: 50, rpm: 3500, clock: 3, efficiency: 1 });
  const points = [...p.real.samples, ...p.ghost.samples].map((s) => s.p);
  const project = catcherProjection(380, 380, FIELD, points);
  for (const q of points) {
    const [x, y] = project(q);
    assert.ok(x >= 0 && x <= 380 && y >= 0 && y <= 380, `${x}, ${y}`);
  }
  const [lo, hi] = profileRange(p, 1, -0.6, 0.6, 0.1);
  assert.ok(hi >= p.right + 0.1 && lo === -0.6, `${lo} ${hi}`);
  const plain = pitch({ mph: 95, rpm: 2300, clock: 12, efficiency: 0.9 });
  assert.deepEqual(profileRange(plain, 1, -0.6, 0.6, 0.1), [-0.6, 0.6], 'an ordinary pitch keeps the usual range');
});
