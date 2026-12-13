import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, contact, curvatureRadius, inside } from '../src/shapes.js';
import { equilibria } from '../src/rest.js';
import { evolute, stableCount, restMap } from '../src/map.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('the evolute of a disc is its centre', () => {
  for (const q of evolute(SHAPES.disc, 12)) {
    close(q.x, 0, 1e-15, 'x');
    close(q.y, 0, 1e-15, 'y');
  }
});

test('the evolute of the ellipse is the astroid with cusps at (a^2 - b^2)/a and (a^2 - b^2)/b', () => {
  const a = 0.078;
  const b = 0.048;
  const pts = evolute(SHAPES.ellipse, 4);
  close(pts[0].x, (a * a - b * b) / a, 1e-12, 'cusp on the long axis');
  close(pts[1].y, -(a * a - b * b) / b, 1e-12, 'cusp on the short axis');
  // Astroid: (a x)^(2/3) + (b y)^(2/3) = (a^2 - b^2)^(2/3).
  for (const q of evolute(SHAPES.ellipse, 50)) {
    const lhs = Math.abs(a * q.x) ** (2 / 3) + Math.abs(b * q.y) ** (2 / 3);
    close(lhs, (a * a - b * b) ** (2 / 3), 1e-9, 'on the astroid');
  }
});

test('each evolute point is the centre of curvature of its contact point', () => {
  for (const key of ['egg', 'pebble', 'triangle']) {
    const shape = SHAPES[key];
    const n = 36;
    const pts = evolute(shape, n);
    for (let i = 0; i < n; i++) {
      const phi = (i / n) * 2 * Math.PI;
      const c = contact(shape, phi);
      close(Math.hypot(c.x - pts[i].x, c.y - pts[i].y), Math.abs(curvatureRadius(shape, phi)), 1e-12, key);
    }
  }
});

test('the count of stable rests agrees with the rest finder everywhere inside', () => {
  for (const key of ['egg', 'ellipse', 'pebble', 'triangle']) {
    const shape = SHAPES[key];
    for (let i = 0; i < 60; i++) {
      const q = { x: 0.06 * Math.cos(i * 2.39996) * Math.sqrt(i / 60), y: 0.06 * Math.sin(i * 2.39996) * Math.sqrt(i / 60) };
      if (!inside(shape, q, 0.003)) continue;
      const stable = equilibria(shape, q).rests.filter((r) => r.stable).length;
      assert.equal(stableCount(shape, q), stable, `${key} at ${q.x}, ${q.y}`);
    }
  }
});

test('crossing the ellipse evolute changes the count by one rest', () => {
  const cusp = (0.078 ** 2 - 0.048 ** 2) / 0.078;
  assert.equal(stableCount(SHAPES.ellipse, { x: 0.98 * cusp, y: 0 }), 2);
  assert.equal(stableCount(SHAPES.ellipse, { x: 1.02 * cusp, y: 0 }), 1);
  assert.equal(stableCount(SHAPES.ellipse, { x: 0, y: 0.02 }), 2);
});

test('the map marks cells outside the outline and counts the rest', () => {
  const shape = SHAPES.ellipse;
  const box = { x0: -0.08, x1: 0.08, y0: -0.05, y1: 0.05 };
  const map = restMap(shape, box, 32, 20, (q) => inside(shape, q));
  assert.equal(map[0], -1, 'corner outside');
  const centre = map[10 * 32 + 16];
  assert.equal(centre, 2);
  const counts = new Set(map);
  assert.deepEqual([...counts].sort(), [-1, 1, 2]);
  // The map's cells agree with the point count.
  for (let r = 0; r < 20; r += 3) {
    for (let c = 0; c < 32; c += 5) {
      const v = map[r * 32 + c];
      if (v < 0) continue;
      const q = { x: box.x0 + ((c + 0.5) / 32) * 0.16, y: box.y1 - ((r + 0.5) / 20) * 0.1 };
      assert.equal(v, stableCount(shape, q, 360), `${r} ${c}`);
    }
  }
});
