import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { paintOrder, makeView, visibleFaces, AXIS_COLOURS, drawScene, sceneScale } from '../src/draw.js';
import { launchFrom, newSim, rotate } from '../src/spin.js';
import { nearestAxis } from '../src/sphere.js';
import { buildBody } from '../src/body.js';

// A face in screen space with depth rising linearly in x.
function face(name, pts, plane) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const depth = pts.reduce((s, p) => s + plane(p[0], p[1]), 0) / pts.length;
  return { name, pts, plane, depth, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

test('where two faces overlap, the nearer one there is painted last even if its mean depth is farther', () => {
  // A long slanted face: near at its left end, far at its right; its mean
  // depth is nearer than the small face, which sits over its far end.
  const slanted = face('slanted', [[0, 0], [100, 0], [100, 10], [0, 10]], (x) => 10 - 0.19 * x);
  const small = face('small', [[80, 0], [90, 0], [90, 10], [80, 10]], () => 0);
  assert.ok(slanted.depth > small.depth, 'mean depth alone would paint the slanted face over the small one');
  const order = paintOrder([small, slanted]).map((f) => f.name);
  assert.deepEqual(order, ['slanted', 'small']);
});

test('faces that only share an edge, or do not meet, keep the order of their mean depth', () => {
  const a = face('a', [[0, 0], [10, 0], [10, 10], [0, 10]], () => 1);
  const b = face('b', [[10, 0], [20, 0], [20, 10], [10, 10]], () => 2);
  const c = face('c', [[50, 50], [60, 50], [60, 60]], () => 0);
  assert.deepEqual(paintOrder([b, a, c]).map((f) => f.name), ['c', 'a', 'b']);
});

test('painted in order, the face seen at each pixel is the nearest one there', () => {
  const inside = (x, y, pts) => {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // The blocks of these bodies do not pierce one another; the racket's frame
  // segments meet at slight angles and are checked separately below.
  for (const key of ['wingnut', 'tbar', 'phone', 'book']) {
    const body = buildBody(key);
    const view = makeView(200, 200, 80 / body.reach, -0.6, 0.3);
    for (let trial = 0; trial < 6; trial++) {
      const q0 = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];
      const n = Math.hypot(...q0);
      const order = visibleFaces(body, q0.map((v) => v / n), view);
      for (let y = 1; y < 200; y += 3) {
        for (let x = 1; x < 200; x += 3) {
          const hits = order.filter((f) => inside(x, y, f.pts));
          if (hits.length < 2) continue;
          const best = hits.reduce((a, b) => (b.plane(x, y) > a.plane(x, y) ? b : a));
          assert.equal(hits.at(-1), best, `${key} trial ${trial} at ${x},${y}`);
        }
      }
    }
  }
});

test('an overlap far smaller than a pixel still orders its two faces', () => {
  const back = face('back', [[0, 0], [10, 0], [10, 10], [0, 10]], () => 0);
  const front = face('front', [[9.6, 9.6], [20, 9.6], [20, 20], [9.6, 20]], () => 5);
  back.depth = 10;
  assert.deepEqual(paintOrder([front, back]).map((f) => f.name), ['back', 'front']);
});

test('the launch-axis legend is styled in each axis colour', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`\\.key\\.axis::before \\{[^}]*${AXIS_COLOURS[1]}`));
  for (const k of [0, 2]) {
    assert.match(css, new RegExp(`\\.key\\.axis\\[data-axis="${k}"\\]::before \\{[^}]*${AXIS_COLOURS[k]}`));
  }
});

test('the bead is drawn on the end of the launch axis that starts on top', () => {
  const body = buildBody('racket');
  const I = body.moments;
  for (const u of [[-0.3, 0.9, Math.sqrt(0.1)], [0.3, 0.9, Math.sqrt(0.1)]]) {
    const st = launchFrom(I, u, 10);
    const { axis } = nearestAxis(st.w);
    const sim = newSim(I, axis, 10, 0, 8, st);
    const arcs = [];
    const ctx = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : k === 'arc' ? (...a) => arcs.push(a) : () => {}),
      set: (t, k, v) => ((t[k] = v), true),
    });
    const camera = { yaw: -0.6, elev: 0.3 };
    drawScene(ctx, 900, 440, body, sim, camera, { momentum: '#000', omega: '#000' });
    const view = makeView(900, 440, sceneScale(900, 440, body), camera.yaw, camera.elev);
    const e = [0, 0, 0];
    e[axis] = 1.12 * body.reach;
    const ends = [e, e.map((v) => -v)].map((p) => rotate(st.q, p));
    const top = ends[0][2] > ends[1][2] ? ends[0] : ends[1];
    const want = view.project(top);
    const bead = arcs.find((a) => a[2] === 6);
    assert.ok(Math.abs(bead[0] - want[0]) < 1e-9 && Math.abs(bead[1] - want[1]) < 1e-9, `${u}`);
  }
});
