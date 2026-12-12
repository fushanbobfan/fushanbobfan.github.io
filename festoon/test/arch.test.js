import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, fixedRise, buildArch, crossings, bestThrust, stands, minThickness, thrustPoints, polygonAreaCentroid } from '../src/arch.js';

test('each centre line runs from springing to springing through its crown', () => {
  for (const [name, rise] of [['catenary', 4], ['parabola', 4], ['semicircle', 5], ['pointed', 5 * Math.sqrt(3)]]) {
    const c = SHAPES[name](10, 4);
    const a = c(0);
    const b = c(1);
    const top = c(0.5);
    assert.ok(Math.abs(a.x + 5) < 1e-9 && Math.abs(a.y) < 1e-6, `${name} left`);
    assert.ok(Math.abs(b.x - 5) < 1e-9 && Math.abs(b.y) < 1e-6, `${name} right`);
    assert.ok(Math.abs(top.x) < 1e-9 && Math.abs(top.y - rise) < 1e-6, `${name} crown ${top.y}`);
  }
  assert.equal(fixedRise('semicircle', 10), 5);
  assert.equal(fixedRise('catenary', 10), null);
});

test('the ring is cut into blocks of the right size', () => {
  const r = 1;
  const t = 0.2;
  const arch = buildArch(SHAPES.semicircle(2 * r), t, 40);
  const area = arch.blocks.reduce((s, b) => s + b.area, 0);
  // A half annulus.
  const exact = (Math.PI / 2) * ((r + t / 2) ** 2 - (r - t / 2) ** 2);
  assert.ok(Math.abs(area - exact) / exact < 0.002, `${area} vs ${exact}`);
  assert.equal(arch.joints.length, 41);
  const crown = arch.joints[20];
  assert.ok(Math.abs(crown.inner.x) < 1e-12 && Math.abs(crown.outer.x) < 1e-12);
  assert.ok(Math.abs(crown.outer.y - crown.inner.y - t) < 1e-12);
  const sq = polygonAreaCentroid([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 }]);
  assert.deepEqual(sq, { area: 2, cx: 1, cy: 0.5 });
});

test('a semicircular arch needs a ring 0.1075 of its radius thick', () => {
  // The Couplet-Heyman problem with each block's weight at its centroid
  // (Milankovitch's solution, tabulated by Rizzi, Rusconi and Cocchetti,
  // 2014): t / r = 0.107478, the line touching the inner face 54.48 degrees
  // from the crown. With hinges only at joints the value is approached from
  // below as the blocks get finer.
  const coarse = minThickness(SHAPES.semicircle(2), 2, 80);
  const fine = minThickness(SHAPES.semicircle(2), 2, 160);
  assert.ok(fine < 0.107478 && fine > 0.10740, `160 blocks: t/r = ${fine}`);
  assert.ok(fine >= coarse, `finer blocks need at least as much: ${coarse} -> ${fine}`);
  const arch = buildArch(SHAPES.semicircle(2), fine, 160);
  const best = bestThrust(arch);
  assert.ok(Math.abs(best.margin) < 1e-3, `margin ${best.margin}`);
  // Touches the outside at the crown and the springing, the inside between.
  assert.ok(best.t[0] > 0.99 && best.t[best.t.length - 1] > 0.99, 'outside at crown and springing');
  const inner = best.t.indexOf(Math.min(...best.t));
  const angle = (inner / 80) * 90;
  assert.ok(best.t[inner] < 0.01 && Math.abs(angle - 54.48) < 1.2, `inside at ${angle} degrees`);
});

test('the verdict does not depend on the arch\'s size', () => {
  for (const span of [0.001, 0.01, 10, 1000]) {
    assert.equal(stands(buildArch(SHAPES.semicircle(span), 0.05 * span, 32)), false, `${span} thin`);
    assert.equal(stands(buildArch(SHAPES.semicircle(span), 0.06 * span, 32)), true, `${span} thick`);
    const m = bestThrust(buildArch(SHAPES.semicircle(span), 0.06 * span, 32)).margin;
    const ref = bestThrust(buildArch(SHAPES.semicircle(10), 0.6, 32)).margin;
    assert.ok(Math.abs(m - ref) < 1e-4, `${span}: ${m} vs ${ref}`);
  }
});

test('a very thin ring still gets its best, far outside, line of thrust', () => {
  const best = bestThrust(buildArch(SHAPES.semicircle(10), 0.05, 32));
  assert.ok(best.margin < -4, `${best.margin}`);
  assert.ok(Math.abs(Math.min(...best.t) - best.margin) < 1e-3);
});

test('the pointed arch keeps its thickness at the sharp crown', () => {
  const arch = buildArch(SHAPES.pointed(10), 1, 32);
  const crown = arch.joints[16];
  // Faces are arcs of radius 9.5 and 10.5 about the opposite springing.
  assert.ok(Math.abs(Math.hypot(crown.inner.x - 5, crown.inner.y) - 9.5) < 1e-9);
  assert.ok(Math.abs(Math.hypot(crown.outer.x - 5, crown.outer.y) - 10.5) < 1e-9);
  for (const j of [arch.joints[10], arch.joints[22]]) {
    assert.ok(Math.abs(Math.hypot(j.outer.x - j.inner.x, j.outer.y - j.inner.y) - 1) < 1e-9);
  }
});

test('thinner than that it falls, thicker it stands', () => {
  assert.equal(stands(buildArch(SHAPES.semicircle(2), 0.1, 40)), false);
  assert.equal(stands(buildArch(SHAPES.semicircle(2), 0.115, 40)), true);
  assert.ok(bestThrust(buildArch(SHAPES.semicircle(2), 0.1, 40)).margin < 0);
  assert.ok(bestThrust(buildArch(SHAPES.semicircle(2), 0.3, 40)).margin > 0.2);
});

test('a thin arch shaped like a hanging chain carries its thrust along its centre', () => {
  const arch = buildArch(SHAPES.catenary(10, 4), 0.02, 40);
  const best = bestThrust(arch);
  assert.ok(best.margin > 0.4, `margin ${best.margin}`);
  for (const t of best.t) assert.ok(Math.abs(t - 0.5) < 0.1, `${t}`);
  // The catenary needs far less stone than a parabola of the same rise.
  const cat = minThickness(SHAPES.catenary(10, 4), 10, 40);
  const par = minThickness(SHAPES.parabola(10, 4), 10, 40);
  assert.ok(cat < 0.005 * 10, `catenary ${cat}`);
  assert.ok(par > 2 * cat, `parabola ${par}`);
});

test('a flat arch pushes harder sideways than a tall one', () => {
  const flat = bestThrust(buildArch(SHAPES.catenary(10, 2), 0.3, 40)).thrustRatio;
  const tall = bestThrust(buildArch(SHAPES.catenary(10, 8), 0.3, 40)).thrustRatio;
  assert.ok(flat > 2 * tall, `${flat} vs ${tall}`);
});

test('the line of thrust runs from springing to springing through the joints', () => {
  const arch = buildArch(SHAPES.pointed(10), 1, 40);
  const best = bestThrust(arch);
  const pts = thrustPoints(arch, best.t);
  assert.equal(pts.length, 41);
  assert.ok(Math.abs(pts[0].x + pts[40].x) < 1e-9 && Math.abs(pts[0].y - pts[40].y) < 1e-12);
  assert.ok(Math.abs(pts[20].x) < 1e-12);
  // Recomputing the crossings from H and y0 gives the same points.
  const again = crossings(arch, best.H, best.y0);
  assert.deepEqual(again, best.t);
});

test('the check that an arch stands agrees with its best line of thrust', () => {
  for (const [rise, t] of [[1, 0.001], [4, 0.001], [9, 0.002523], [9, 0.0026], [9, 0.0024]]) {
    const arch = buildArch(SHAPES.catenary(10, rise), t, 32);
    const best = bestThrust(arch);
    assert.equal(stands(arch), best.margin >= 0, `rise ${rise}, ${t} m: margin ${best.margin}`);
    const lowest = Math.min(...best.t);
    const highest = Math.max(...best.t);
    assert.ok(lowest >= best.margin - 1e-5 && highest <= 1 - best.margin + 1e-5, `rise ${rise}, ${t} m: ${lowest}..${highest}`);
  }
  assert.equal(minThickness(SHAPES.catenary(10, 1), 10, 32), 0, 'a low chain-shaped arch stands at the floor');
  const tall = minThickness(SHAPES.catenary(10, 9), 10, 32);
  assert.ok(tall > 0.002 && tall < 0.003, `${tall}`);
});

test('a ring too thick for its blocks near a sharp crown is flagged, and the page never builds one', () => {
  assert.equal(buildArch(SHAPES.pointed(10), 6, 32).valid, false);
  for (const shape of ['catenary', 'parabola', 'semicircle', 'pointed']) {
    for (const rise of [1, 9]) {
      assert.equal(buildArch(SHAPES[shape](10, rise), 2, 32).valid, true, `${shape} ${rise}`);
    }
  }
  const min = minThickness(SHAPES.pointed(10), 10, 32);
  assert.ok(min > 0.3 && min < 0.5, `${min}`);
});
