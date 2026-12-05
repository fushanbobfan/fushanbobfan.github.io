import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HULLS } from '../src/hulls.js';
import { makeSection, floatAt, gzCurve, upright, curveFeatures } from '../src/hydrostatics.js';
import {
  sceneMap, sceneScale, metacentreAt, curveFrame, metreStep, drawScene, drawCurve, SCENE_METRES,
} from '../src/draw.js';

const DEG = Math.PI / 180;

// A context that accepts every drawing call and records the points drawn.
function recorder(width, height) {
  const points = [];
  const canvas = { width, height };
  const ctx = new Proxy({ canvas }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'moveTo' || key === 'lineTo' || key === 'arc') return (x, y) => points.push([x, y]);
      if (key === 'fillText') return (text, x, y) => points.push([x, y, text]);
      return () => {};
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  });
  return { ctx, points };
}

const palette = new Proxy({}, { get: (_, k) => String(k) });

test('the scene keeps the water surface still and every hull on the canvas at any heel', () => {
  const W = 640;
  const H = 560;
  assert.equal(sceneScale(W, H), Math.min(W / SCENE_METRES.across, H / SCENE_METRES.down));
  for (const hull of Object.values(HULLS)) {
    for (const kg of [1, hull.kg, 6]) {
      for (const draft of [1, 3, 5]) {
        const s = makeSection(hull.outline, draft, kg);
        for (let d = -180; d <= 180; d += 5) {
          const f = floatAt(s, d * DEG);
          const map = sceneMap(W, H, f.level);
          const [, wy] = map.toPx([0, f.level]);
          assert.ok(Math.abs(wy - map.waterY) < 1e-9);
          for (const p of f.hull) {
            const [x, y] = map.toPx(p);
            assert.ok(x >= 0 && x <= W && y >= 0 && y <= H, `${hull.label} ${draft} ${kg} ${d}: ${x}, ${y}`);
          }
        }
      }
    }
  }
});

test('the metacentre at a small heel is near M from the upright figures', () => {
  const s = makeSection(HULLS.cargo.outline, 3, 3.5);
  const { gm } = upright(s);
  const f = floatAt(s, 2 * DEG);
  const m = metacentreAt(f.phi, f.b);
  // Distance from G along the centreline.
  assert.ok(Math.abs(Math.hypot(...m) - gm) < 0.01);
  assert.equal(metacentreAt(0.5 * DEG, f.b), null);
  assert.equal(metacentreAt(40 * DEG, f.b), null);
});

test('the curve frame maps heel both ways and always shows half a metre either side', () => {
  const f = curveFrame(820, 320, [[0, 0], [90, 0.1], [180, 0]]);
  assert.ok(f.lo < -0.5 && f.hi > 0.5);
  assert.equal(f.heel(f.x(37)), 37);
  assert.equal(f.heel(-50), 0);
  assert.equal(f.heel(5000), 180);
  assert.ok(f.y(0) < f.y1 && f.y(0) > f.y0);
  assert.equal(metreStep(1, 260), 0.2);
  assert.equal(metreStep(4.4, 260), 1);
});

test('drawing the scene and the curve stays inside the canvas', () => {
  const s = makeSection(HULLS.catamaran.outline, 2, 4);
  const curve = gzCurve(s);
  const features = curveFeatures(s, curve);
  const { ctx, points } = recorder(820, 320);
  drawCurve(ctx, { curve, heel: 30, gz: 2.2, gm: upright(s).gm, features, palette });
  assert.ok(points.length > 180);
  for (const [x, y] of points) assert.ok(x >= 0 && x <= 820 && y >= 0 && y <= 320, `${x}, ${y}`);
  const scene = recorder(640, 560);
  const f = floatAt(s, 30 * DEG);
  drawScene(scene.ctx, { float: f, righting: f.gz, palette, metres: { heel: 'h', lever: 'l' } });
  assert.ok(scene.points.length > 10);
});

test('M is left out when it would fall off the canvas', () => {
  // A light catamaran at 18 degrees puts M some 40 px above the top edge.
  const s = makeSection(HULLS.catamaran.outline, 1, 4);
  const f = floatAt(s, 18 * DEG);
  assert.ok(metacentreAt(f.phi, f.b));
  const { ctx, points } = recorder(640, 560);
  drawScene(ctx, { float: f, righting: f.gz, palette, metres: { heel: 'h', lever: 'l' } });
  assert.ok(!points.some((p) => p[2] === 'M'));
  for (const [x, y] of points) assert.ok(x >= 0 && x <= 640 && y >= 0 && y <= 560, `${x}, ${y}`);
  // Near upright on the cargo ship it is drawn.
  const c = makeSection(HULLS.cargo.outline, 3, 3.5);
  const g = floatAt(c, 10 * DEG);
  const near = recorder(640, 560);
  drawScene(near.ctx, { float: g, righting: g.gz, palette, metres: { heel: 'h', lever: 'l' } });
  assert.ok(near.points.some((p) => p[2] === 'M'));
});
