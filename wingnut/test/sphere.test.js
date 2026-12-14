import { test } from 'node:test';
import assert from 'node:assert/strict';
import { level, unitMomentum, polhode, polhodeLevels, nearestAxis, pickSphere } from '../src/sphere.js';
import { launchFrom, newSim, advance, momentumWorld, motionPeriod } from '../src/spin.js';
import { makeView } from '../src/draw.js';
import { buildBody } from '../src/body.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const I = buildBody('racket').moments;

test('every polhode point is a unit vector on its level, circling the axis the level calls for', () => {
  const { levels, separatrix } = polhodeLevels(I, 4);
  assert.equal(levels.length, 8);
  close(separatrix, 1 / I[1], 1e-15);
  for (const h of [...levels, separatrix]) {
    const { around, loops } = polhode(I, h, 90);
    assert.equal(around, h <= 1 / I[1] ? 2 : 0);
    assert.equal(loops.length, 2);
    for (const pts of loops) {
      for (const u of pts) {
        close(Math.hypot(...u), 1, 1e-12);
        close(level(I, u), h, 1e-12 * h);
      }
    }
  }
});

test('the separatrix loops pass through both ends of the middle axis', () => {
  const { loops } = polhode(I, 1 / I[1], 160);
  for (const pts of loops) {
    const best = Math.max(...pts.map((u) => Math.abs(u[1])));
    close(best, 1, 1e-9);
  }
});

test('levels run from near each stable axis toward the separatrix', () => {
  const { levels } = polhodeLevels(I, 5);
  const below = levels.filter((h) => h < 1 / I[1]);
  const above = levels.filter((h) => h > 1 / I[1]);
  assert.equal(below.length, 5);
  assert.equal(above.length, 5);
  for (const h of levels) assert.ok(h > 1 / I[2] && h < 1 / I[0]);
});

test('seen from the body, a running spin keeps its momentum direction on one polhode', () => {
  const sim = newSim(I, 1, 20, 0.05);
  const h = level(I, unitMomentum(I, sim.st.w));
  for (let i = 0; i < 40; i++) {
    advance(I, sim, 0.05);
    close(level(I, unitMomentum(I, sim.st.w)), h, 1e-8 * h);
  }
});

test('launching from a direction on the sphere puts the momentum straight up along it', () => {
  const u = [0.3, 0.9, Math.sqrt(1 - 0.09 - 0.81)];
  const st = launchFrom(I, u, 12);
  close(Math.hypot(...st.w), 12, 1e-12);
  const Lb = unitMomentum(I, st.w);
  for (let k = 0; k < 3; k++) close(Lb[k], u[k], 1e-12);
  const L = momentumWorld(I, st);
  close(L[0], 0, 1e-12 * Math.hypot(...L));
  close(L[1], 0, 1e-12 * Math.hypot(...L));
  assert.ok(L[2] > 0);
  const sim = newSim(I, 1, 12, 0, 8, st);
  assert.equal(sim.st, st);
  assert.ok(Number.isFinite(motionPeriod(I, st.w).period));
});

test('picking a screen point finds the sphere point drawn there, on the side facing the camera', () => {
  const width = 900;
  const height = 420;
  const scale = 170;
  for (const [yaw, elev] of [[-0.7, 0.45], [1.2, -0.3], [3, 1.1]]) {
    const view = makeView(width, height, scale, yaw, elev);
    for (const [x, y] of [[450, 210], [500, 150], [380, 300], [450 + 169, 210]]) {
      const p = pickSphere(x, y, width, height, scale, yaw, elev);
      close(Math.hypot(...p), 1, 1e-12);
      const back = view.project(p);
      close(back[0], x, 1e-9);
      close(back[1], y, 1e-9);
      assert.ok(view.depth(p) >= 0);
    }
    assert.equal(pickSphere(450 + 171, 210, width, height, scale, yaw, elev), null);
  }
});

test('the nearest axis and the angle from it', () => {
  assert.deepEqual(nearestAxis([0, 0, -2]), { axis: 2, angle: 0 });
  const r = nearestAxis([1, 1, 0]);
  assert.equal(r.axis, 0);
  close(r.angle, Math.PI / 4, 1e-12);
});

test('the separatrix is two great circles in planes through the middle axis', () => {
  const c = Math.sqrt((1 / I[1] - 1 / I[2]) / (1 / I[0] - 1 / I[1]));
  for (const pts of polhode(I, 1 / I[1], 200).loops) {
    for (const u of pts) close(Math.abs(u[0]), c * Math.abs(u[2]), 1e-9);
  }
});

test('each separatrix loop reaches both ends of the middle axis, and other loops stay on their own side', () => {
  for (const pts of polhode(I, 1 / I[1], 400).loops) {
    close(Math.max(...pts.map((u) => u[1])), 1, 1e-9);
    close(Math.min(...pts.map((u) => u[1])), -1, 1e-9);
  }
  const { levels } = polhodeLevels(I, 3);
  for (const h of levels) {
    const { around, loops } = polhode(I, h, 120);
    const signs = loops.map((pts) => new Set(pts.map((u) => Math.sign(u[around]))));
    assert.deepEqual([...signs[0]], [1]);
    assert.deepEqual([...signs[1]], [-1]);
    for (const pts of loops) {
      // A closed loop: it ends where it began, and goes all the way round.
      for (let k = 0; k < 3; k++) close(pts[0][k], pts[pts.length - 1][k], 1e-12);
      const others = [0, 1, 2].filter((k) => k !== around);
      for (const k of others) {
        assert.ok(Math.max(...pts.map((u) => u[k])) > 0 && Math.min(...pts.map((u) => u[k])) < 0, `h ${h} axis ${k}`);
      }
    }
  }
});

test('the bead marks the end of the launch axis that starts on top, whichever way it points', async () => {
  const { rotate } = await import('../src/spin.js');
  for (const u of [[-0.3, 0.9, Math.sqrt(0.1)], [0.3, 0.9, Math.sqrt(0.1)], [0.2, -0.95, Math.sqrt(1 - 0.04 - 0.9025)]]) {
    const st = launchFrom(I, u, 10);
    const { axis } = nearestAxis(st.w);
    const sim = newSim(I, axis, 10, 0, 8, st);
    const e = [0, 0, 0];
    e[axis] = sim.upEnd;
    assert.ok(rotate(st.q, e)[2] > 0, `${u}`);
  }
});
