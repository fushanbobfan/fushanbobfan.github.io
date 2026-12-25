import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawCombs, drawBeat, combX, WIDE, COMB, BEAT, SPAN } from '../src/scope.js';
import { INTERVALS } from '../src/beats.js';

function recorder() {
  const made = { words: [], lines: [], boxes: [] };
  const ctx = new Proxy({}, {
    get: (_, key) => (...args) => {
      if (key === 'fillText') made.words.push({ s: args[0], x: args[1], y: args[2] });
      if (key === 'lineTo') made.lines.push(args);
      if (key === 'fillRect') made.boxes.push(args);
    },
    set: () => true,
  });
  return { ctx, made };
}

test('the shaded pair is the one the interval is named for', () => {
  for (const [key, { up, low }] of Object.entries(INTERVALS)) {
    for (const off of [-50, 0, 50]) {
      const { ctx, made } = recorder();
      drawCombs(ctx, key, 200, off, ['a', 'b']);
      const [, [x, , w]] = made.boxes;
      const inside = made.words.filter((t) => t.s.startsWith('×') && t.x >= x && t.x <= x + w).map((t) => t.s);
      assert.deepEqual(inside, [`×${up}`, `×${low}`], `${key} ${off}`);
      for (const t of made.words) assert.ok(t.x >= 0 && t.x <= WIDE && t.y > 8 && t.y < COMB - 8, `${key} ${t.s}`);
    }
  }
});

test('overtones keep to one scale', () => {
  assert.ok(Math.abs(combX(400, 200) - combX(200, 200) - (combX(200, 200) - combX(0, 200))) < 1e-9);
});

test('the beat picture has one waist for every beat in its two seconds', () => {
  for (const rate of [1, 3.5, 10]) {
    const { ctx, made } = recorder();
    drawBeat(ctx, 'fifth', rate, 0);
    // The upper edge comes first, left to right; the tick marks come last.
    const edge = made.lines.slice(0, 2 * (WIDE - 60) + 1).map(([, y]) => y);
    const waists = edge.filter((y, i) => i > 0 && i < edge.length - 1 && y >= edge[i - 1] && y > edge[i + 1]).length;
    assert.equal(waists, Math.floor(rate * SPAN + 0.5), String(rate));
    assert.ok(Math.min(...edge) > 0 && Math.max(...edge) < BEAT);
  }
});

test('half a beat on, the picture starts at its waist', () => {
  const start = (phase) => {
    const { ctx, made } = recorder();
    drawBeat(ctx, 'fifth', 2, phase);
    return made.lines[0][1];
  };
  assert.ok(start(0) < start(0.25) && start(0.25) < start(0.5));
  assert.ok(Math.abs(start(0) - start(1)) < 1e-9);
});
