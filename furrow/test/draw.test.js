import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawArms, drawConstruction, drawOverlay, drawProfile, frame, heightScale, hex, shade } from '../src/draw.js';
import { rayAngle } from '../src/wave.js';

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

test('the construction puts the energy dot on the line it reports, at the ray angle', () => {
  for (const deg of [0, 35, 70]) {
    const theta = (deg * Math.PI) / 180;
    const ctx = recorder();
    const { seen, energy } = drawConstruction(ctx, 820, 440, theta, colours);
    assert.ok(Math.abs(seen - rayAngle(theta)) < 1e-12);
    // The energy dot is the arc of radius 5; it must sit on the line from the boat at angle seen.
    const dot = ctx.calls.find((c) => c[0] === 'arc' && c[3] === 5);
    const x0 = 60;
    const y0 = 220;
    assert.ok(Math.abs((y0 - dot[2]) - (dot[1] - x0) * Math.tan(seen)) < 1e-9);
    assert.ok(dot[1] > x0 && energy[0] > 0);
    // The coloured ray from the boat reaches the right edge at the angle seen.
    assert.ok(ctx.calls.some((c) => c[0] === 'lineTo' && c[1] === 820 && Math.abs((y0 - c[2]) - (820 - x0) * Math.tan(seen)) < 1e-9));
  }
});

test('the construction draws the four energy circles and both Kelvin lines', () => {
  const ctx = recorder();
  drawConstruction(ctx, 820, 440, 0.6, colours);
  const d = Math.min(820 - 120, 2 * (220 - 34)) * 0.95;
  const circles = ctx.calls.filter((c) => c[0] === 'arc' && c[3] > 5);
  const has = (cx, r) => circles.some((c) => Math.abs(c[1] - cx) < 1e-9 && Math.abs(c[2] - 220) < 1e-9 && Math.abs(c[3] - r) < 1e-9);
  for (const f of [0.25, 0.5, 0.75, 1]) assert.ok(has(60 + 0.75 * f * d, 0.25 * f * d), `energy circle for ${f}`);
  assert.ok(has(60 + 0.5 * d, 0.5 * d), 'the crest circle');
  const ends = ctx.calls.filter((c) => c[0] === 'lineTo' && c[1] === 820).map((c) => c[2]);
  const off = (820 - 60) * Math.tan(Math.asin(1 / 3));
  for (const y of [220 - off, 220 + off]) assert.ok(ends.some((e) => Math.abs(e - y) < 1e-6));
});

test('the crest label stays on the canvas for every slider value', () => {
  for (let deg = 0; deg <= 88; deg += 1) {
    const ctx = recorder();
    drawConstruction(ctx, 820, 440, (deg * Math.PI) / 180, colours);
    const label = ctx.calls.find((c) => c[0] === 'fillText' && c[1] === 'crest');
    assert.ok(label[2] >= 20 && label[2] <= 800 && label[3] >= 8 && label[3] <= 432, `at ${deg} degrees the label is at ${label[2]}, ${label[3]}`);
  }
});

test('the arms chart puts each point, the Kelvin line and the current boat in place', () => {
  const ctx = recorder();
  const points = [{ froude: 0.5, angle: 17.5 }, { froude: 2, angle: 9 }, { froude: 3, angle: 6 }];
  drawArms(ctx, 820, 260, points, 18, { froude: 1, angle: 17.6 }, colours);
  const x = (fr) => 44 + ((fr - 0.5) / 2.5) * (820 - 44 - 14);
  const y = (deg) => 260 - 34 - (deg / 21) * (260 - 12 - 34);
  const dots = ctx.calls.filter((c) => c[0] === 'arc');
  for (const p of points) assert.ok(dots.some((d) => Math.abs(d[1] - x(p.froude)) < 1e-9 && Math.abs(d[2] - y(p.angle)) < 1e-9 && d[3] === 2.5));
  assert.ok(dots.some((d) => Math.abs(d[1] - x(1)) < 1e-9 && Math.abs(d[2] - y(17.6)) < 1e-9 && d[3] === 5), 'the boat on screen');
  assert.ok(ctx.calls.some((c) => c[0] === 'lineTo' && c[1] === 820 - 14 && Math.abs(c[2] - y(19.4712)) < 0.01), 'the Kelvin line');
  // The fitted curve passes 18 / 1.5 = 12 degrees at Froude number 1.5, where
  // the measured points have no vertex.
  assert.ok(ctx.calls.some((c) => c[0] === 'lineTo' && Math.abs(c[1] - x(1.5)) < 3 && Math.abs(c[2] - y(12)) < 0.5), 'the fitted curve');
});

test('the arms chart leaves out the fit and the marker until they exist', () => {
  const ctx = recorder();
  drawArms(ctx, 820, 260, [], NaN, null, colours);
  assert.equal(ctx.calls.filter((c) => c[0] === 'arc').length, 0);
  assert.equal(ctx.calls.filter((c) => c[0] === 'stroke').length, 3); // axes, Kelvin line, empty points path
});
