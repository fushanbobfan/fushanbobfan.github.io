import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASEBALL, GRAVITY, RPM, acceleration, cross, dot, liftCoefficient, norm, spinVector } from '../src/ball.js';

const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

test('the lift fit is continuous where its two pieces meet', () => {
  assert.equal(liftCoefficient(0), 0);
  assert.ok(close(liftCoefficient(0.1), 0.15));
  assert.ok(close(liftCoefficient(0.1 + 1e-12), 0.15, 1e-9));
  assert.ok(close(liftCoefficient(0.25), 0.24));
});

test('backspin points the spin to the catcher\'s left and pushes the ball up', () => {
  const w = spinVector([1, 0, 0], 2000, 12, 1);
  assert.ok(close(norm(w), 2000 * RPM));
  assert.ok(w[1] < 0 && close(w[0], 0) && close(w[2], 0));
  const a = acceleration(BASEBALL, [40, 0, 0], w);
  assert.ok(a[2] > -GRAVITY, 'falls slower than gravity alone');
  assert.ok(close(a[1], 0));
});

test('each clock position pushes the ball the way it names', () => {
  const dirs = { 3: [0, 1, 0], 6: [0, 0, -1], 9: [0, -1, 0] };
  for (const [clock, push] of Object.entries(dirs)) {
    const v = [38, 0, -1];
    const w = spinVector(v, 2400, Number(clock), 1);
    const spinOnly = acceleration(BASEBALL, v, w);
    const none = acceleration(BASEBALL, v, [0, 0, 0]);
    const magnus = spinOnly.map((x, i) => x - none[i]);
    const along = dot(magnus, push) / norm(magnus);
    assert.ok(along > 0.99, `clock ${clock}: ${along}`);
  }
});

test('the push is square to the flight path even when the ball leaves at an angle', () => {
  const v = [30, 4, 6];
  const w = spinVector(v, 2200, 1.5, 1);
  assert.ok(close(dot(w, v), 0, 1e-9), 'all of the spin pushes');
  const g = spinVector(v, 2200, 1.5, 0);
  assert.ok(close(norm(cross(g, v)), 0, 1e-9), 'pure gyro spin lies along the path');
});

test('gyro spin adds no force, and efficiency splits the spin without changing its size', () => {
  const v = [38, 0, 0];
  const plain = acceleration(BASEBALL, v, [0, 0, 0]);
  const gyro = acceleration(BASEBALL, v, spinVector(v, 2500, 9, 0));
  for (let i = 0; i < 3; i++) assert.ok(close(plain[i], gyro[i]));
  for (const e of [0, 0.3, 0.7, 1]) assert.ok(close(norm(spinVector(v, 2500, 9, e)), 2500 * RPM));
});

test('drag on a 40 m/s baseball pulls back about as hard as its weight pulls down', () => {
  // ½ρAC_D v² / m = 0.5·1.2·π·0.0366²·0.35·1600 / 0.145 ≈ 9.75 m/s².
  const a = acceleration(BASEBALL, [40, 0, 0], [0, 0, 0]);
  assert.ok(close(a[0], -9.75, 0.01), String(a[0]));
  assert.ok(close(a[2], -GRAVITY));
});

test('a ball at rest feels only gravity', () => {
  assert.deepEqual(acceleration(BASEBALL, [0, 0, 0], [0, 100, 0]), [0, 0, -GRAVITY]);
});
