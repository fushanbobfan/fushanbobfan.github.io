import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawOverlay, drawProfile, frame, heightScale, hex, shade } from '../src/draw.js';

// A 2D context that records calls and accepts any property.
function recorder() {
  const calls = [];
  return new Proxy({ calls }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => calls.push([key, ...args]);
    },
    set(target, key, value) {
      calls.push(['set', key, value]);
      return true;
    },
  });
}

const colours = { ink: '#222222', muted: '#666666', rule: '#cccccc', accent: '#b5452a' };

test('hex colours parse and bad ones fall back to grey', () => {
  assert.deepEqual(hex('#1d4a66'), [29, 74, 102]);
  assert.deepEqual(hex('nonsense'), [128, 128, 128]);
});

test('the colour scale skips unfilled cells and ignores the tallest few', () => {
  const grid = new Float32Array(100).fill(NaN);
  for (let i = 0; i < 50; i += 1) grid[i] = i % 2 ? i / 50 : -i / 50;
  grid[0] = 40; // one huge spike under the hull
  const s = heightScale(grid, 0.9);
  assert.ok(s < 1 && s > 0.8, `scale ${s}`);
  assert.equal(heightScale(new Float32Array(4).fill(NaN)), 0);
});

test('troughs are deep, crests light, still and unfilled water half way', () => {
  const px = shade(Float32Array.from([-1, 1, 0, NaN, 5]), 1, '#000000', '#c8c8c8');
  assert.deepEqual([...px.slice(0, 4)], [0, 0, 0, 255]);
  assert.deepEqual([...px.slice(4, 8)], [200, 200, 200, 255]);
  assert.deepEqual([...px.slice(8, 12)], [100, 100, 100, 255]);
  assert.deepEqual([...px.slice(12, 16)], [100, 100, 100, 255]);
  assert.deepEqual([...px.slice(16, 20)], [200, 200, 200, 255]); // clipped
});

test('the boat sits at the middle of the left edge, at the grid scale', () => {
  assert.deepEqual(frame(960, 768, { length: 300 }), { x0: 0, y0: 384, px: 3.2 });
});

test('the overlay draws both edges, both arms, the hull and the scale bar', () => {
  const ctx = recorder();
  drawOverlay(ctx, 960, 768, { length: 300 }, { length: 10, lambda: 30, brightest: 12 }, colours);
  const strokes = ctx.calls.filter((c) => c[0] === 'stroke').length;
  assert.equal(strokes, 5);
  assert.ok(ctx.calls.some((c) => c[0] === 'fillText' && c[1] === '30 m, crest to crest'));
  const ends = ctx.calls.filter((c) => c[0] === 'lineTo' && c[1] > 900).map((c) => c[2]);
  const off = (deg) => 960 * Math.tan((deg * Math.PI) / 180);
  for (const y of [384 + off(19.4712), 384 - off(19.4712), 384 + off(12), 384 - off(12)]) {
    assert.ok(ends.some((e) => Math.abs(e - y) < 0.5), `a line should reach the right side at y = ${y}`);
  }
});

test('without a brightest angle only the edges are drawn', () => {
  const ctx = recorder();
  drawOverlay(ctx, 960, 768, { length: 300 }, { length: 10, lambda: 30, brightest: null }, colours);
  assert.equal(ctx.calls.filter((c) => c[0] === 'stroke').length, 3);
});

test('the profile marks its brightest angle', () => {
  const ctx = recorder();
  drawProfile(ctx, 820, 220, { angles: [3, 10, 18, 25], energy: [1, 2, 9, 0.1], brightest: 18 }, colours);
  const dot = ctx.calls.find((c) => c[0] === 'arc');
  const x = 44 + (18 / 30) * (820 - 44 - 14);
  assert.ok(Math.abs(dot[1] - x) < 1e-9);
  assert.equal(dot[2], 12); // the tallest point sits at the top of the plot
});
