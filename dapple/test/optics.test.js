import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SUN_RADIUS, sunImage, moonOffset, visibleShare, gapExtent, rasterGap, kernelRows,
  spot, measure, sunToGap, heightForRatio, viewHalfWidth,
} from '../src/optics.js';
import { makeMask, GRID, SHAPES } from '../src/shapes.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('the Sun\'s image grows with height and stretches along the Sun\'s direction when it is low', () => {
  const high = sunImage(10, 90);
  close(high.across, 10 * SUN_RADIUS, 1e-12);
  close(high.along, high.across, 1e-12);
  close(2 * high.across, 0.093, 0.0005, 'a 10 m gap throws a Sun about 9.3 cm across');
  const low = sunImage(10, 30);
  close(low.across / high.across, 2, 1e-12);
  close(low.along / low.across, 2, 1e-12);
});

test('eclipse geometry: the Moon\'s offset and the share of the Sun left showing', () => {
  assert.equal(moonOffset(0), null);
  assert.equal(visibleShare(0), 1);
  const m = moonOffset(0.5, 90);
  close(m.x, 1, 1e-12);
  close(m.y, 0, 1e-12);
  close(visibleShare(1), 0, 1e-12, 'a Moon as large as the Sun hides it all at magnitude 1');
  // Two equal discs whose centres are one radius apart overlap by 2π/3 − √3/2.
  close(visibleShare(0.5), 1 - (2 * Math.PI / 3 - Math.sqrt(3) / 2) / Math.PI, 1e-12);
  assert.ok(visibleShare(0.3) > visibleShare(0.6));
});

test('gap extent and the raster both keep the open area', () => {
  const mask = makeMask('square');
  const g = gapExtent(mask, GRID, 0.04);
  close(g.width, 0.028, 1e-12);
  close(g.length, 0.028, 1e-12);
  close(g.area, 0.028 * 0.028, 1e-12);
  for (const half of [0.03, 0.2, 1.5]) {
    const r = rasterGap(mask, GRID, 0.04, 90, half);
    const p = (2 * half) / 90;
    close(r.reduce((s, v) => s + v, 0) * p * p, g.area, 1e-12, `half ${half}`);
  }
  assert.deepEqual(gapExtent(new Uint8Array(GRID * GRID), GRID, 0.04), { width: 0, length: 0, area: 0 });
});

test('the kernel rows add up to the area of the Sun\'s image, less the Moon\'s bite', () => {
  const image = sunImage(5, 60);
  const plain = kernelRows(image, 400);
  close(plain.full, Math.PI * image.across * image.along, 1e-3 * plain.full);
  const bitten = kernelRows(image, 400, moonOffset(0.5, 30));
  const lit = bitten.rows.reduce((s, r) => s + r.weight * r.spans.reduce((t, [a, b]) => t + b - a, 0), 0);
  close(lit / bitten.full, visibleShare(0.5, 30), 2e-3);
});

test('close to the ground the spot is the gap itself, in full sunlight', () => {
  const mask = makeMask('triangle');
  const r = spot({ mask, n: GRID, gapWidth: 0.04, height: 0.03, elevation: 90, m: 120 });
  const s = measure(r);
  close(s.peak, 1, 1e-9);
  const g = gapExtent(mask, GRID, 0.04);
  close(s.litArea, g.area, 0.06 * g.area);
  close(s.width, g.width, 2 * r.pixel);
});

test('far from the ground the spot is the Sun\'s image, round and dim, whatever the gap', () => {
  for (const shape of Object.keys(SHAPES)) {
    const mask = makeMask(shape);
    const g = gapExtent(mask, GRID, 0.03);
    const r = spot({ mask, n: GRID, gapWidth: 0.03, height: 25, elevation: 90, m: 140 });
    const s = measure(r);
    const d = 2 * r.image.across;
    close(s.width, d, 0.1 * d, `${shape} width`);
    close(s.length, d, 0.1 * d, `${shape} length`);
    close(s.peak, g.area / (Math.PI * r.image.across ** 2), 0.12 * s.peak, `${shape} peak`);
  }
});

test('the light through the gap is all accounted for, eclipse or not', () => {
  const mask = makeMask('star');
  const g = gapExtent(mask, GRID, 0.05);
  for (const [height, elevation, eclipse] of [[0.1, 90, 0], [3, 45, 0], [12, 25, 0], [8, 70, 0.6], [15, 40, 0.85]]) {
    const r = spot({ mask, n: GRID, gapWidth: 0.05, height, elevation, eclipse, m: 120 });
    close(measure(r).total, g.area * visibleShare(eclipse), 2e-3 * g.area, `${height} m ${elevation}° ${eclipse}`);
  }
});

test('a low Sun stretches a far spot along its direction by 1 / sin e', () => {
  const mask = makeMask('square');
  const r = spot({ mask, n: GRID, gapWidth: 0.02, height: 20, elevation: 30, m: 160 });
  const s = measure(r);
  close(s.length / s.width, 2, 0.15);
});

test('an eclipse crescent sits opposite the Moon across the spot, mirrored left to right', () => {
  const mask = makeMask('square');
  const m = 120;
  // Moon at the upper right of the Sun in the sky.
  const r = spot({ mask, n: GRID, gapWidth: 0.02, height: 25, elevation: 90, eclipse: 0.6, moonAngle: 45, m });
  let sx = 0, sy = 0, sum = 0;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const v = r.light[j * m + i];
    sx += v * (i + 0.5 - m / 2);
    sy += v * (m / 2 - j - 0.5);
    sum += v;
  }
  // The lit part of the Sun is at its lower left; on the ground that lands
  // nearer the viewer (−y) and to the right (+x).
  assert.ok(sx / sum > 2, `x ${sx / sum}`);
  assert.ok(sy / sum < -2, `y ${sy / sum}`);
});

test('the ratio of Sun image to gap, and the height that gives a ratio, agree', () => {
  const g = gapExtent(makeMask('square'), GRID, 0.04);
  const h = heightForRatio(4, 60, g);
  close(sunToGap(h, 60, g), 4, 1e-12);
  assert.equal(sunToGap(1, 90, { width: 0, length: 0 }), Infinity);
  assert.ok(viewHalfWidth(0.04, sunImage(h, 60)) > 0.04);
});

test('a thin crescent near totality still lets through exactly the uncovered share', () => {
  const mask = makeMask('square');
  const g = gapExtent(mask, GRID, 0.1);
  const r = spot({ mask, n: GRID, gapWidth: 0.1, height: 0.02 * 10 ** (73 / 40), elevation: 90, eclipse: 0.95 });
  close(measure(r).total, g.area * visibleShare(0.95), 1e-3 * g.area * visibleShare(0.95));
});

test('a closed gap gives a dark ground without running the convolution', () => {
  const r = spot({ mask: new Uint8Array(GRID * GRID), n: GRID, gapWidth: 0.04, height: 5, elevation: 90 });
  assert.equal(measure(r).peak, 0);
});

test('on a repeating canopy no light is lost off the edge, even with a low Sun', () => {
  const mask = makeMask('star');
  const g = gapExtent(mask, GRID, 0.05);
  for (const [height, elevation] of [[2, 90], [20, 20], [20, 10]]) {
    const r = spot({ mask, n: GRID, gapWidth: 0.05, height, elevation, m: 100, half: 0.025, wrap: true });
    close(measure(r).total, g.area, 2e-3 * g.area, `${height} m ${elevation}°`);
  }
  const clipped = spot({ mask, n: GRID, gapWidth: 0.05, height: 20, elevation: 20, m: 100, half: 0.025 });
  assert.ok(measure(clipped).total < 0.5 * g.area);
});

test('wrapping changes nothing while the spot stays inside the view', () => {
  const mask = makeMask('triangle');
  const a = spot({ mask, n: GRID, gapWidth: 0.04, height: 1, elevation: 90, m: 80 });
  const b = spot({ mask, n: GRID, gapWidth: 0.04, height: 1, elevation: 90, m: 80, half: a.half, wrap: true });
  let worst = 0;
  for (let k = 0; k < a.light.length; k++) worst = Math.max(worst, Math.abs(a.light[k] - b.light[k]));
  assert.ok(worst < 1e-9, `${worst}`);
});
