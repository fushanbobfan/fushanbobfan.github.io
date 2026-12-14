import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rotate, quatFromTo, quatMul, wDot, step, energy, momentumWorld, launch,
  smallWobble, ellipticK, motionPeriod, advance, newSim, meanFlipGap,
} from '../src/spin.js';
import { buildBody } from '../src/body.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const DEG = Math.PI / 180;
const I = [1, 2, 3];

test('quaternions rotate vectors and carry one direction onto another', () => {
  const q = [Math.cos(Math.PI / 4), 0, 0, Math.sin(Math.PI / 4)];
  const v = rotate(q, [1, 0, 0]);
  close(v[0], 0, 1e-12);
  close(v[1], 1, 1e-12);
  for (const [a, b] of [
    [[1, 0, 0], [0, 0, 1]],
    [[0.6, 0.8, 0], [0, -0.6, 0.8]],
    [[0, 0, 1], [0, 0, -1]],
    [[0, 0, 1], [0, 0, 1]],
  ]) {
    const r = rotate(quatFromTo(a, b), a);
    for (let k = 0; k < 3; k++) close(r[k], b[k], 1e-12);
  }
  const p = quatMul(q, q);
  close(rotate(p, [1, 0, 0])[0], -1, 1e-12, 'two quarter turns');
});

test("Euler's equations leave a spin about any one principal axis alone", () => {
  for (const axis of [0, 1, 2]) {
    const w = [0, 0, 0];
    w[axis] = 5;
    assert.deepEqual(wDot(I, w).map((x) => Math.abs(x)), [0, 0, 0]);
  }
});

test('energy and angular momentum in space hold steady through many flips', () => {
  const b = buildBody('racket');
  const sim = newSim(b.moments, 1, 4 * 2 * Math.PI, 1 * DEG);
  const E0 = energy(b.moments, sim.st.w);
  const L0 = momentumWorld(b.moments, sim.st);
  close(L0[0], 0, 1e-9 * Math.hypot(...L0), 'launched with L straight up');
  close(L0[1], 0, 1e-9 * Math.hypot(...L0));
  advance(b.moments, sim, 20);
  const L1 = momentumWorld(b.moments, sim.st);
  close(energy(b.moments, sim.st.w) / E0, 1, 1e-8, 'energy');
  for (let k = 0; k < 3; k++) close(L1[k], L0[k], 1e-7 * Math.hypot(...L0), `L${k}`);
  assert.ok(sim.flips.length >= 6, `${sim.flips.length} flips`);
});

test('a spin about the middle axis grows a wobble; about the others it stays small', () => {
  const rate = 10;
  assert.equal(smallWobble(I, 1, rate).grows, true);
  close(smallWobble(I, 1, rate).lambda, rate * Math.sqrt((1 * 1) / (1 * 3)), 1e-12);
  assert.equal(smallWobble(I, 0, rate).grows, false);
  assert.equal(smallWobble(I, 2, rate).grows, false);
  close(smallWobble(I, 2, rate).nu, rate * Math.sqrt((2 * 1) / (1 * 2)), 1e-12);
  for (const axis of [0, 2]) {
    const sim = newSim(I, axis, rate, 2 * DEG);
    let worst = 0;
    for (let i = 0; i < 200; i++) {
      advance(I, sim, 0.05);
      const w = sim.st.w;
      worst = Math.max(worst, Math.acos(Math.abs(w[axis]) / Math.hypot(...w)));
    }
    assert.ok(worst < 4 * DEG, `axis ${axis}: ${worst / DEG}°`);
    assert.equal(sim.flips.length, 0);
  }
});

test('a small wobble about the middle axis grows at the predicted rate', () => {
  const rate = 10;
  const wob = 1e-6;
  const sim = newSim(I, 1, rate, wob);
  const { lambda } = smallWobble(I, 1, rate);
  advance(I, sim, 0.5);
  const off = (w) => Math.hypot(w[0], w[2]);
  const a = off(sim.st.w);
  advance(I, sim, 0.5);
  const b = off(sim.st.w);
  close(Math.log(b / a) / 0.5, lambda, 0.01 * lambda);
});

test('K(m) from the arithmetic-geometric mean matches known values', () => {
  close(ellipticK(0), Math.PI / 2, 1e-15);
  close(ellipticK(0.5), 1.8540746773013719, 1e-14);
  close(ellipticK(0.99), 3.6956373629898747, 1e-13);
  assert.equal(ellipticK(1), Infinity);
});

test('the simulated flips come exactly as often as the elliptic-function period says', () => {
  for (const key of ['racket', 'tbar', 'phone', 'book', 'wingnut']) {
    const b = buildBody(key);
    for (const wob of [0.5 * DEG, 5 * DEG]) {
      const rate = 3 * 2 * Math.PI;
      const sim = newSim(b.moments, 1, rate, wob);
      const { period, around } = motionPeriod(b.moments, sim.st.w);
      assert.ok([0, 2].includes(around));
      advance(b.moments, sim, Math.min(40, 4.2 * period));
      const gap = meanFlipGap(sim.flips);
      assert.ok(gap !== null, `${key} ${wob}`);
      close(gap, period / 2, 2e-4 * period, `${key} wobble ${wob / DEG}°`);
    }
  }
});

test('near the stable axes the period tends to that of the small wobble', () => {
  for (const axis of [0, 2]) {
    const st = launch(I, axis, 10, 1e-4);
    const { period, around } = motionPeriod(I, st.w);
    assert.equal(around, axis);
    close(period, (2 * Math.PI) / smallWobble(I, axis, 10).nu, 1e-6);
  }
});

test('a spin exactly about the middle axis never flips', () => {
  const st = launch(I, 1, 10, 0);
  assert.equal(motionPeriod(I, st.w).period, Infinity);
});

test('the trace keeps only its window and the flip gap needs two flips', () => {
  const sim = newSim(I, 1, 10, 0.05, 2);
  advance(I, sim, 5);
  assert.ok(sim.trace[0].t >= sim.st.t - 2 - 1e-9);
  assert.ok(sim.trace.length > 200);
  assert.equal(meanFlipGap([1]), null);
  close(meanFlipGap([1, 2, 3.5]), 1.25, 1e-12);
});

test('a spin balanced on the separatrix is described as a knife edge, with no time between flips', async () => {
  const { spinSentence, flipText, pathText } = await import('../src/readout.js');
  const body = buildBody('racket');
  const period = { around: 2, m: 1, period: Infinity };
  const small = smallWobble(body.moments, 1, 10);
  for (const tilt of [0, 3]) {
    const s = spinSentence(body, 1, tilt, small, period);
    assert.match(s, /knife edge/);
    assert.doesNotMatch(s, /every never/);
  }
  assert.match(flipText(1, period), /^at most once, in theory/);
  assert.match(spinSentence(body, 1, 3, small, period), /turns over at most once/);
  assert.match(spinSentence(body, 1, 0, small, period), /never turn over/);
  const { seenText } = await import('../src/readout.js');
  assert.equal(seenText(3, 0.5, Infinity), '3 flips, every 0.50 s on average');
  assert.equal(seenText(1, null, Infinity), '1 flip');
  assert.match(pathText(1, period), /separatrix/);
});
