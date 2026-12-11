import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hexToRgb, groundColour, cellAt, niceLength, paintSpot, drawGapOutline, drawLadder, panelAt, panelSize } from '../src/draw.js';
import { makeMask, GRID } from '../src/shapes.js';

test('colours parse and blend from shade to sunlight', () => {
  assert.deepEqual(hexToRgb('#ff8000'), [255, 128, 0]);
  assert.deepEqual(hexToRgb(' #fff '), [255, 255, 255]);
  assert.deepEqual(hexToRgb('not a colour'), [0, 0, 0]);
  const shade = [0, 0, 0], sun = [200, 100, 40];
  assert.deepEqual(groundColour(0, shade, sun), shade);
  assert.deepEqual(groundColour(1, shade, sun), sun);
  assert.deepEqual(groundColour(3, shade, sun), sun);
  assert.ok(groundColour(0.1, shade, sun)[0] > 20, 'faint light still shows');
});

test('cells are found from pointer positions and edges are refused', () => {
  const canvas = { getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 400 }) };
  assert.deepEqual(cellAt(canvas, 10, 20, 40), [0, 0]);
  assert.deepEqual(cellAt(canvas, 409, 419, 40), [39, 39]);
  assert.equal(cellAt(canvas, 410, 100, 40), null);
  assert.equal(cellAt(canvas, 5, 100, 40), null);
});

test('scale bars take 1, 2 or 5 of a power of ten, near a quarter of the view', () => {
  assert.equal(niceLength(0.04), 0.01);
  assert.equal(niceLength(0.09), 0.02);
  assert.equal(niceLength(0.25), 0.05);
  assert.ok(Math.abs(niceLength(3) - 0.5) < 1e-12);
});

function recorder(w, h) {
  const calls = [];
  const ctx = new Proxy({ canvas: { width: w, height: h } }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'createImageData') return (a, b) => ({ width: a, height: b, data: new Uint8ClampedArray(a * b * 4) });
      return (...args) => calls.push([key, ...args]);
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  });
  return { ctx, calls };
}

test('the spot is painted pixel by pixel, bright where the light is', () => {
  const { ctx, calls } = recorder(20, 20);
  const m = 4;
  const light = new Float64Array(m * m);
  light[1 * m + 1] = 1;
  paintSpot(ctx, { light, m }, { shade: '#000000', sun: '#ffffff' });
  const [, img] = calls.find((c) => c[0] === 'putImageData');
  const px = (x, y) => img.data[(y * 20 + x) * 4];
  assert.equal(px(19, 19), 0);
  assert.ok(px(7, 7) > 200);
  assert.equal(img.data[3], 255);
});

test('the gap outline traces only the edges of open cells', () => {
  const { ctx, calls } = recorder(100, 100);
  const mask = new Uint8Array(GRID * GRID);
  mask[0] = 1;
  drawGapOutline(ctx, mask, GRID, 0.04, 0.02, '#f00');
  assert.equal(calls.filter((c) => c[0] === 'lineTo').length, 4);
  const { ctx: ctx2, calls: calls2 } = recorder(100, 100);
  drawGapOutline(ctx2, makeMask('square'), GRID, 0.04, 0.05, '#f00');
  // A 28 × 28 block of cells has 4 × 28 edge segments.
  assert.equal(calls2.filter((c) => c[0] === 'lineTo').length, 112);
});

test('the ladder panels sit side by side, each painted into its own box', () => {
  const { ctx, calls } = recorder(300, 120);
  const light = new Float64Array(16).fill(0.5);
  const rung = (height) => ({ height, label: 'x', result: { light, m: 4, half: 0.05 } });
  const size = drawLadder(ctx, [rung(1), rung(2), rung(4)], {
    mask: makeMask('square'), n: GRID, gapWidth: 0.04, colours: { shade: '#000000', sun: '#ffffff' }, scaled: true, current: 1,
  });
  assert.equal(size, 86);
  const puts = calls.filter((c) => c[0] === 'putImageData');
  assert.deepEqual(puts.map((c) => [c[2], c[3]]), [[10, 10], [106, 10], [202, 10]]);
  assert.equal(puts[0][1].width, 86);
  assert.equal(calls.filter((c) => c[0] === 'strokeRect').length, 1);
});

test('clicks map to the painted panels, not to equal strips', () => {
  const size = panelSize(960, 6);
  assert.equal(size, 148);
  assert.equal(panelAt(10, 960, 6), 0);
  assert.equal(panelAt(5, 960, 6), -1);
  assert.equal(panelAt(10 + 148 + 4, 960, 6), -1);
  const sixth = 10 + 5 * (148 + 10);
  assert.equal(panelAt(sixth, 960, 6), 5);
  assert.equal(panelAt(sixth - 1, 960, 6), -1);
  assert.equal(panelAt(959, 960, 6), -1);
});
