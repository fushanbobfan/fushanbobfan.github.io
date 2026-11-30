import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REFERENCE_THICKNESS,
  BLACK_ONSET,
  BLACK_THICKNESS,
  poiseuilleThickness,
  drainedThickness,
  filmThickness,
  blackDepth,
  startTime,
  heightOfThickness,
  profile,
} from '../src/drain.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${msg ?? ''} ${a} vs ${b}`);

test('the similarity profile satisfies the drainage equation', () => {
  // dh/dt + d/dz (rho g h^3 / (12 mu)) = 0, checked by finite differences.
  const mu = 1e-3;
  const rho = 1000;
  const g = 9.81;
  const h = (z, t) => poiseuilleThickness(z, t, mu, rho, g) * 1e-9;
  const q = (z, t) => (rho * g * h(z, t) ** 3) / (12 * mu);
  for (const [z, t] of [[0.01, 100], [0.03, 900], [0.005, 20]]) {
    const dt = t * 1e-5;
    const dz = z * 1e-5;
    const dhdt = (h(z, t + dt) - h(z, t - dt)) / (2 * dt);
    const dqdz = (q(z + dz, t) - q(z - dz, t)) / (2 * dz);
    assert.ok(Math.abs(dhdt + dqdz) < 1e-6 * Math.abs(dhdt), `${z} ${t}: ${dhdt} ${dqdz}`);
  }
});

test('the page profile has the similarity shape, with the chosen rate', () => {
  const tau = 30;
  close(drainedThickness(1, tau, tau), REFERENCE_THICKNESS, 1e-12);
  // Ratios match the water solution at any two heights and times.
  const page = drainedThickness(0.25, 60, tau) / drainedThickness(1, 15, tau);
  const water = poiseuilleThickness(0.0125, 60) / poiseuilleThickness(0.05, 15);
  close(page, water, 1e-12);
  assert.equal(drainedThickness(0, 10, tau), 0);
});

test('the film never goes below the black film, and turns black below the onset', () => {
  const tau = 20;
  for (let s = 0; s <= 1; s += 0.01) {
    for (const t of [1, 10, 100, 1000]) {
      const h = filmThickness(s, t, tau);
      assert.ok(h >= BLACK_THICKNESS);
      const drained = drainedThickness(s, t, tau);
      if (drained < BLACK_ONSET) assert.equal(h, BLACK_THICKNESS);
      else assert.equal(h, drained);
    }
  }
});

test('the black film edge is where the drained film reaches the onset, and grows with time', () => {
  const tau = 25;
  for (const t of [5, 40, 200]) {
    const s = blackDepth(t, tau);
    close(drainedThickness(s, t, tau), BLACK_ONSET, 1e-9);
  }
  close(blackDepth(80, tau) / blackDepth(40, tau), 2, 1e-12);
  assert.equal(blackDepth(1e9, tau), 1);
});

test('a run starts with the bottom of the film 3 micrometres thick', () => {
  const tau = 30;
  close(drainedThickness(1, startTime(tau), tau), 3000, 1e-12);
});

test('a band of fixed thickness moves down in proportion to time', () => {
  const tau = 30;
  for (const h of [100, 207, 500]) {
    const s1 = heightOfThickness(h, 10, tau);
    close(drainedThickness(s1, 10, tau), h, 1e-12);
    close(heightOfThickness(h, 20, tau), 2 * s1, 1e-12);
  }
});

test('the drawn column samples row centres', () => {
  const rows = 8;
  const col = profile(rows, 12, 30);
  assert.equal(col.length, rows);
  col.forEach((h, i) => assert.equal(h, filmThickness((i + 0.5) / rows, 12, 30)));
  for (let i = 1; i < rows; i++) assert.ok(col[i] >= col[i - 1]);
});

test('a run multiplies film time steadily, ignores long gaps and stops at three quarters black', async () => {
  const { createRun, stopTime, STOP_DEPTH, MAX_GAP } = await import('../src/drain.js');
  const tau = 30;
  const run = createRun(tau);
  close(run.t, startTime(tau), 1e-12);
  assert.ok(run.advance(0.1, 4));
  close(run.t, startTime(tau) * Math.exp(0.4), 1e-12);
  // Two half frames reach the same time as one whole frame.
  const other = createRun(tau);
  other.advance(0.05, 4);
  other.advance(0.05, 4);
  close(other.t, run.t, 1e-12);
  assert.equal(run.advance(MAX_GAP + 0.01, 4), false);
  close(run.t, startTime(tau) * Math.exp(0.4), 1e-12);
  assert.equal(run.advance(0, 4), false);
  while (!run.done) run.advance(0.4, 10);
  close(run.t, stopTime(tau), 1e-12);
  close(blackDepth(run.t, tau), 0.75, 1e-12);
  assert.equal(STOP_DEPTH, 0.75);
  run.restart();
  close(run.t, startTime(tau), 1e-12);
});

test('seeking keeps the share of the run across a change of rate', async () => {
  const { createRun } = await import('../src/drain.js');
  const a = createRun(30);
  a.advance(0.3, 10);
  const b = createRun(90);
  b.seek(a.share);
  close(b.share, a.share, 1e-12);
  close(b.t / a.t, 3, 1e-9);
  b.seek(1);
  assert.equal(b.done, true);
  b.seek(-1);
  close(b.t, b.start, 1e-12);
});
