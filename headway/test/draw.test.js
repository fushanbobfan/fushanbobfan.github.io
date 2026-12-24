import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackPoint, pillSpots, pickBus, trailPieces, sawTop, LOOP, PILL, COLOURS } from '../src/draw.js';
import { newSim, advance, position, bunches } from '../src/route.js';
import { stopRecord } from '../src/waits.js';
import { STOPS } from '../src/timetable.js';

const usual = { buses: 4, perMinute: 1.2, board: 5 };

test('the loop closes, runs at an even pace and its normals point out', () => {
  const n = 2400;
  const length = 4 * LOOP.half + 2 * Math.PI * LOOP.radius;
  for (let i = 0; i < n; i++) {
    const a = trackPoint((i / n) * STOPS);
    const b = trackPoint(((i + 1) / n) * STOPS);
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    assert.ok(Math.abs(step - length / n) < 0.02, `${i}: ${step}`);
    assert.ok(Math.abs(Math.hypot(a.nx, a.ny) - 1) < 1e-12);
    assert.ok(Math.abs(a.nx * (b.x - a.x) + a.ny * (b.y - a.y)) < 0.02);
    assert.ok(a.ny * (a.y - LOOP.cy) + a.nx * (a.x - LOOP.cx) > 0);
  }
});

test('buses never cover each other and stay on the picture, even all in a bunch', () => {
  for (const buses of [2, 4, 6]) {
    for (const seed of [1, 2]) {
      const sim = newSim({ ...usual, buses, perMinute: 0.3 * buses, seed });
      let together = 0;
      for (let i = 0; i < 1500; i++) {
        advance(sim, 12);
        together = Math.max(together, ...bunches(sim).map((g) => g.length));
        const spots = pillSpots(sim);
        spots.forEach((p, a) => {
          assert.ok(p.x > PILL.w / 2 && p.x < 900 - PILL.w / 2 && p.y > PILL.h / 2 && p.y < 424 - PILL.h / 2);
          spots.slice(a + 1).forEach((q) => assert.ok(Math.abs(p.x - q.x) >= PILL.w || Math.abs(p.y - q.y) >= PILL.h));
        });
      }
      assert.ok(together >= Math.min(buses, 3), `${buses}: ${together}`);
    }
  }
});

test('a click picks the bus under it', () => {
  const sim = newSim(usual);
  advance(sim, 100);
  for (const p of pillSpots(sim)) assert.equal(pickBus(sim, p.x, p.y), p.id);
  assert.equal(pickBus(sim, LOOP.cx, LOOP.cy), -1);
  assert.equal(pickBus(sim, pillSpots(sim)[0].x, pillSpots(sim)[0].y - PILL.h / 2 - 4), 0);
  // In a bunch, each bus is picked anywhere on it, not only at its middle.
  advance(sim, 4 * 3600);
  assert.ok(bunches(sim).length);
  for (const p of pillSpots(sim)) {
    for (const dy of [-9, 0, 9]) assert.equal(pickBus(sim, p.x + 20, p.y + dy), p.id);
  }
});

test('trail pieces stay on the diagram, join up and end at the bus', () => {
  const sim = newSim({ ...usual, seed: 2 });
  advance(sim, 9000);
  const from = 9000 - 7200;
  for (const bus of sim.buses) {
    const pieces = trailPieces(sim, bus, from);
    pieces.forEach(([a, b], i) => {
      assert.ok(a.x >= -1e-6 && b.x <= STOPS + 1e-6 && a.t >= from && b.t <= 9000, `${a.x} ${b.x}`);
      if (i) {
        const [, end] = pieces[i - 1];
        assert.equal(end.t, a.t);
        const jump = Math.abs(end.x - a.x);
        assert.ok(jump < 1e-9 || Math.abs(jump - STOPS) < 1e-9);
      }
    });
    assert.ok(Math.abs(pieces.at(-1)[1].x - (position(sim, bus) % STOPS)) < 1e-9);
  }
});

test('every bus has a colour white text can be read on', () => {
  assert.equal(new Set(COLOURS).size, 6);
  for (const c of COLOURS) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    assert.ok(1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) >= 4.5, c);
  }
});

test('the waiting chart is tall enough for every slope and every dot', () => {
  for (const settings of [usual, { ...usual, buses: 2, perMinute: 2 }]) {
    const sim = newSim({ ...settings, seed: 2 });
    for (let i = 0; i < 12; i++) {
      advance(sim, 1500);
      for (let s = 0; s < STOPS; s++) {
        const record = stopRecord(sim, s);
        const high = sawTop(record, 2 * sim.plan.gap);
        assert.equal(high % 600, 0);
        assert.ok(record.calls.every((c) => c.gap <= high) && record.people.every((p) => p.wait <= high));
      }
    }
  }
});
