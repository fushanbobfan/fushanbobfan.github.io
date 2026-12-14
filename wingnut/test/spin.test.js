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

test('the energy sink turns the momentum toward lower energy without changing its length', async () => {
  const { sink } = await import('../src/spin.js');
  const body = buildBody('phone');
  for (const w of [[3, 1, 0.5], [-0.2, 4, 1], [0.1, 0.1, -5]]) {
    const { D, eta } = sink(body.moments, w, 0.2);
    const L = w.map((x, i) => body.moments[i] * x);
    close(D[0] * L[0] + D[1] * L[1] + D[2] * L[2], 0, 1e-9 * Math.hypot(...L) ** 2, 'D is square to L');
    assert.ok(D[0] * w[0] + D[1] * w[1] + D[2] * w[2] <= 1e-12, 'energy only falls');
    // The extra turn cancels D as seen from space: η × L = −D.
    const c = [eta[1] * L[2] - eta[2] * L[1], eta[2] * L[0] - eta[0] * L[2], eta[0] * L[1] - eta[1] * L[0]];
    for (let k = 0; k < 3; k++) close(c[k], -D[k], 1e-9 * Math.hypot(...D) + 1e-15);
  }
});

test('losing energy, any spin ends about the axis of largest moment with its angular momentum unchanged', () => {
  for (const key of ['racket', 'phone', 'book']) {
    const body = buildBody(key);
    const I = body.moments;
    for (const axis of [0, 1]) {
      const sim = newSim(I, axis, 2 * 2 * Math.PI, 5 * DEG);
      sim.gamma = 0.3;
      const L0 = momentumWorld(I, sim.st);
      const M = Math.hypot(...L0);
      let E = energy(I, sim.st.w);
      for (let i = 0; i < 120; i++) {
        advance(I, sim, 0.5);
        const e = energy(I, sim.st.w);
        assert.ok(e <= E * (1 + 1e-12), `${key}: energy rose`);
        E = e;
      }
      const L1 = momentumWorld(I, sim.st);
      for (let k = 0; k < 3; k++) close(L1[k], L0[k], 1e-8 * M, `${key} axis ${axis} L${k}`);
      const w = sim.st.w;
      assert.ok(Math.abs(w[2]) / Math.hypot(...w) > 0.999, `${key} from axis ${axis}`);
      close(E, (M * M) / (2 * I[2]), 1e-3 * E, 'the least energy for its angular momentum');
    }
  }
});

test('a spin about the axis of largest moment only settles as it loses energy', () => {
  const sim = newSim(I, 2, 10, 10 * DEG);
  sim.gamma = 0.2;
  advance(I, sim, 30);
  const w = sim.st.w;
  assert.ok(Math.abs(w[2]) / Math.hypot(...w) > 0.9999);
  assert.equal(sim.flips.length, 0);
});

test('the long path keeps a sample every thirtieth of a second for the last minute', () => {
  const sim = newSim(I, 1, 10, 0.1);
  advance(I, sim, 70);
  assert.equal(sim.path.length, 1800);
  const gaps = sim.path.slice(1).map((p, i) => p.t - sim.path[i].t);
  assert.ok(Math.min(...gaps) >= 1 / 30 - 1e-12 && Math.max(...gaps) < 1 / 30 + 0.001);
});

test('small wobbles across zero are not counted as flips, real swings are', () => {
  const quiet = newSim(I, 0, 10, 0, 8, launch(I, 2, 10, 5 * DEG));
  advance(I, quiet, 10);
  assert.equal(quiet.flips.length, 0);
  const real = newSim(I, 1, 10, 5 * DEG);
  advance(I, real, 10);
  assert.ok(real.flips.length >= 4);
});

test('once the page says flipping has stopped under a drain, no flip follows', async () => {
  const { drainingFlipText } = await import('../src/readout.js');
  const body = buildBody('racket');
  const Ib = body.moments;
  for (const [axis, tilt] of [[1, 1 * DEG], [0, 5 * DEG], [1, 20 * DEG]]) {
    const sim = newSim(Ib, axis, 4 * Math.PI, tilt);
    sim.gamma = 0.1;
    let stoppedAt = null;
    for (let i = 0; i < 1200 && stoppedAt === null; i++) {
      advance(Ib, sim, 0.05);
      const text = drainingFlipText(Ib, axis, motionPeriod(Ib, sim.st.w), sim.st.w, true, sim.armed);
      if (text.startsWith('no longer')) stoppedAt = sim.st.t;
    }
    assert.ok(stoppedAt !== null, `axis ${axis}: settles`);
    const before = sim.flips.length;
    advance(Ib, sim, 30);
    assert.equal(sim.flips.length, before, `axis ${axis}: flips after ${stoppedAt}`);
  }
});

test('a spin exactly about a principal axis is left alone by the drain', () => {
  for (const axis of [0, 1]) {
    const sim = newSim(I, axis, 10, 0);
    sim.gamma = 0.3;
    const E0 = energy(I, sim.st.w);
    advance(I, sim, 20);
    close(energy(I, sim.st.w), E0, 1e-12 * E0);
  }
});

test('drain wording: the end state names its exception, and every state of the drain has its own words', async () => {
  const R = await import('../src/readout.js');
  const body = buildBody('racket');
  const Ib = body.moments;
  assert.match(R.lossSentence(body, 0.5), /unless it was spun exactly about one of the other two axes/);
  assert.doesNotMatch(R.lossSentence(body, 0.5), /whichever axis/);
  assert.match(R.lossSentence(body, 0.5, false), /^The drain is off now\./);
  const small = smallWobble(Ib, 2, 10);
  const steady = motionPeriod(Ib, launch(Ib, 2, 10, 5 * DEG).w);
  assert.equal(R.growthText(2, small, steady, 'draining'), 'shrinks as energy drains');
  assert.match(R.growthText(2, small, steady, 'drained'), /^changed as energy drained/);
  assert.match(R.spinSentence(body, 2, 5, small, steady, 'drained'), /the drain is off now/);
  // On the separatrix with the drain on, no promise of a single last flip.
  const sep = { around: 2, m: 1, period: Infinity };
  assert.equal(R.drainingFlipText(Ib, 1, sep, [0.01, 1, 0.01], true, false), 'at changing intervals while energy drains');
  assert.match(R.spinSentence(body, 1, 0.6, smallWobble(Ib, 1, 10), sep, 'draining'), /at changing intervals/);
  // Past the edge of a steady axis, the drain withdraws the fixed interval too.
  const t = buildBody('tbar');
  const edge = motionPeriod(t.moments, launch(t.moments, 0, 10, 40 * DEG).w);
  assert.notEqual(edge.around, 0, 'the T-handle tipped 40° off its stem is past the edge');
  assert.match(R.spinSentence(t, 0, 40, smallWobble(t.moments, 0, 10), edge, false), /every \d/);
  assert.doesNotMatch(R.spinSentence(t, 0, 40, smallWobble(t.moments, 0, 10), edge, 'draining'), /every \d/);
});
