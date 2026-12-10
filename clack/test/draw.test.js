import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_LIFT, layout, toCanvas, toWorld, ballAt, angleUnder, drawCradle, drawForces, drawSplit, forceFrame,
  splitFrame, pairColour,
} from '../src/draw.js';
import { makeCradle, lift, advance } from '../src/physics.js';
import { summarize } from '../src/readout.js';

const DEG = Math.PI / 180;

// A context that records the points it is asked to draw.
function recorder(width, height) {
  const points = [];
  const ctx = {
    canvas: { width, height },
    points,
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText: () => ({ width: 10 }),
  };
  for (const name of ['moveTo', 'lineTo', 'fillText', 'fillRect', 'strokeRect']) {
    ctx[name] = (...args) => {
      const [x, y] = name === 'fillText' ? args.slice(1) : args;
      points.push({ name, x, y });
    };
  }
  ctx.arc = (x, y, r) => points.push({ name: 'arc', x, y, r });
  return new Proxy(ctx, {
    get: (target, key) => (key in target ? target[key] : () => {}),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  });
}

const palette = new Proxy({}, { get: () => '#000' });

test('canvas and world coordinates round-trip', () => {
  const c = makeCradle();
  const view = layout(c, 900, 380);
  const p = toCanvas(view, 0.03, -0.15);
  const w = toWorld(view, p.x, p.y);
  assert.ok(Math.abs(w.x - 0.03) < 1e-12 && Math.abs(w.y + 0.15) < 1e-12);
});

test('every ball stays on the canvas at the widest lift, for every count', () => {
  for (let n = 3; n <= 7; n++) {
    for (const gap of [0, 0.002]) {
      const c = makeCradle({ count: n, gap });
      lift(c, [{ side: 'left', count: n - 1, angle: MAX_LIFT }]);
      for (const size of [[900, 380], [520, 300]]) {
        const ctx = recorder(...size);
        drawCradle(ctx, c, layout(c, ...size), palette);
        const balls = ctx.points.filter((q) => q.name === 'arc');
        assert.equal(balls.length, n);
        for (const b of balls) {
          assert.ok(b.x - b.r >= 0 && b.x + b.r <= size[0], `n ${n} x ${b.x}`);
          assert.ok(b.y - b.r >= 0 && b.y + b.r <= size[1], `n ${n} y ${b.y}`);
        }
      }
    }
  }
});

test('picking a ball and the angle that puts it under the pointer', () => {
  const c = makeCradle();
  const view = layout(c, 900, 380);
  for (let i = 0; i < c.n; i++) {
    const b = toCanvas(view, c.pivots[i], -c.length);
    assert.equal(ballAt(c, view, b.x, b.y), i);
    assert.equal(ballAt(c, view, b.x + 3, b.y - 3), i);
  }
  assert.equal(ballAt(c, view, 10, 10), -1);
  const target = toCanvas(view, c.pivots[0] - c.length * Math.sin(20 * DEG), 0).x;
  assert.ok(Math.abs(angleUnder(c, view, 0, target) + 20 * DEG) < 1e-9);
  assert.ok(Math.abs(angleUnder(c, view, 0, -1e6) + MAX_LIFT) < 1e-12);
  assert.ok(Math.abs(angleUnder(c, view, 0, 1e6) - MAX_LIFT) < 1e-12);
});

test('the force chart keeps its lines inside the plot and spans the push', () => {
  const c = makeCradle();
  lift(c, [{ side: 'left', count: 1, angle: 30 * DEG }]);
  while (!c.firstEpisode) advance(c, 0.005);
  const ctx = recorder(520, 280);
  const frame = drawForces(ctx, c.firstEpisode, 'hertz', palette);
  const { box } = frame;
  const lines = ctx.points.filter((q) => q.name === 'lineTo' || q.name === 'moveTo');
  assert.ok(lines.length > 100);
  for (const q of lines) {
    assert.ok(q.x >= box.x - 1e-9 && q.x <= box.x + box.w + 1e-9, `x ${q.x}`);
    assert.ok(q.y >= box.y - 1e-9 && q.y <= box.y + box.h + 1e-9, `y ${q.y}`);
  }
  const again = forceFrame(c.firstEpisode.samples, 520, 280);
  assert.ok(again.tMax > 1e-4 && again.tMax < 5e-4);
  // A sample on each side of zero force.
  assert.ok(frame.fMax > 100);
});

test('the force chart says why it is empty', () => {
  const said = [];
  const ctx = recorder(520, 280);
  ctx.fillText = (text) => said.push(text);
  assert.equal(drawForces(ctx, null, 'hertz', palette), null);
  assert.equal(drawForces(ctx, null, 'ideal', palette), null);
  assert.match(said[0], /Let the balls meet/);
  assert.match(said[1], /no force to plot/);
});

test('the speed bars fit even when a ball leaves faster than v', () => {
  const c = makeCradle({ count: 7 });
  lift(c, [{ side: 'left', count: 3, angle: 30 * DEG }]);
  while (!c.firstEpisode) advance(c, 0.005);
  const s = summarize(c.firstEpisode, c.masses);
  assert.ok(Math.max(...s.ratios) > 1.1);
  const frame = splitFrame(s, 520, 280);
  assert.ok(frame.top >= Math.max(...s.ratios.map(Math.abs)));
  const ctx = recorder(520, 280);
  drawSplit(ctx, s, palette);
  for (const q of ctx.points.filter((p) => p.name === 'fillRect' || p.name === 'strokeRect')) {
    assert.ok(q.y >= frame.box.y - 1e-9 && q.y <= frame.box.y + frame.box.h, `y ${q.y}`);
  }
  assert.equal(drawSplit(recorder(520, 280), null, palette), null);
});

test('each contact has its own colour', () => {
  const colours = new Set([0, 1, 2, 3, 4, 5].map(pairColour));
  assert.equal(colours.size, 6);
});

test('the energy history bands stay inside the plot and stack to the energy left', async () => {
  const { drawHistory, historyFrame } = await import('../src/draw.js');
  const { makeHistory, resetHistory, record } = await import('../src/history.js');
  const { energy, ballEnergies } = await import('../src/physics.js');
  const c = makeCradle({ restitution: 0.9 });
  lift(c, [{ side: 'left', count: 1, angle: 30 * DEG }]);
  const h = makeHistory(c.n);
  resetHistory(h, energy(c));
  for (let k = 0; k < 300; k++) {
    advance(c, 0.02);
    record(h, c.time, ballEnergies(c));
  }
  assert.ok(h.times.length > 250);
  const ctx = recorder(1040, 240);
  const frame = drawHistory(ctx, h, palette);
  const { box } = frame;
  for (const q of ctx.points.filter((p) => p.name === 'lineTo' || p.name === 'moveTo')) {
    assert.ok(q.x >= box.x - 1e-9 && q.x <= box.x + box.w + 1e-9, `x ${q.x}`);
    assert.ok(q.y >= box.y - 1e-9 && q.y <= box.y + box.h + 1e-9, `y ${q.y}`);
  }
  const last = h.shares[h.shares.length - 1].reduce((s, x) => s + x, 0);
  assert.ok(last < 0.9 && last > 0, String(last));
  assert.ok(historyFrame(h, 1040, 240).t1 >= 10);
  assert.equal(drawHistory(recorder(1040, 240), makeHistory(5), palette), null);
});
