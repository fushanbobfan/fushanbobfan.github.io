import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK, characteristic, eigenvalues, growthRate, polyRoots, stableRange, steerPerLean } from '../src/bike.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('polyRoots finds real and complex roots of a known quartic', () => {
  // (s - 1)(s + 2)(s^2 + 2s + 5): roots 1, -2, -1 +- 2i.
  const roots = polyRoots([1, 3, 5, 1, -10]);
  close(roots[0].re, -2, 1e-10);
  close(roots[1].re, -1, 1e-10);
  close(Math.abs(roots[1].im), 2, 1e-10);
  close(roots[3].re, 1, 1e-10);
});

test('the characteristic polynomial vanishes at every eigenvalue', () => {
  for (const v of [0, 2, 4.5, 7]) {
    const c = characteristic(BENCHMARK, v);
    for (const { re, im } of eigenvalues(BENCHMARK, v)) {
      let pr = 0;
      let pi = 0;
      for (const ck of c) [pr, pi] = [pr * re - pi * im + ck, pr * im + pi * re];
      assert.ok(Math.hypot(pr, pi) < 1e-6 * Math.abs(c[4] || 1) + 1e-6, `v=${v}`);
    }
  }
});

test('standing still, the bike falls: eigenvalues +-3.1316 and +-5.5309 (benchmark table)', () => {
  const ev = eigenvalues(BENCHMARK, 0).map((e) => e.re);
  close(ev[0], -5.53094372, 1e-6);
  close(ev[1], -3.13164325, 1e-6);
  close(ev[2], 3.13164325, 1e-6);
  close(ev[3], 5.53094372, 1e-6);
});

test('at 5 m/s every mode decays (benchmark table)', () => {
  const ev = eigenvalues(BENCHMARK, 5);
  close(ev[0].re, -14.0783897, 1e-5);
  close(ev[1].re, -0.7753419, 1e-6);
  close(Math.abs(ev[1].im), 4.4648677, 1e-6);
  close(ev[3].re, -0.3228664, 1e-6);
  assert.ok(growthRate(BENCHMARK, 5) < 0);
});

test('self-stable between the weave and capsize speeds, 4.292 and 6.024 m/s', () => {
  const r = stableRange(BENCHMARK);
  close(r.weave, 4.29238253634111, 1e-8, 'weave');
  close(r.capsize, 6.02426201538837, 1e-8, 'capsize');
  assert.ok(growthRate(BENCHMARK, 4.0) > 0);
  assert.ok(growthRate(BENCHMARK, 6.5) > 0);
});

test('the capsize motion at 8 m/s steers about 0.16 per unit lean', () => {
  const s = growthRate(BENCHMARK, 8);
  assert.ok(Math.abs(steerPerLean(BENCHMARK, 8, s) - 0.16121352) < 1e-6);
});
