import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, contact, curvatureRadius, outline, minCurvatureRadius, inside, clampInside } from '../src/shapes.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('every shape is smooth and strictly convex', () => {
  for (const [key, shape] of Object.entries(SHAPES)) {
    assert.ok(minCurvatureRadius(shape) > 0.005, `${key} ${minCurvatureRadius(shape)}`);
  }
});

test('the derivatives of each support function match finite differences', () => {
  const h = 1e-5;
  for (const [key, shape] of Object.entries(SHAPES)) {
    for (let i = 0; i < 37; i++) {
      const phi = i * 0.17 - 3;
      close(shape.dp(phi), (shape.p(phi + h) - shape.p(phi - h)) / (2 * h), 1e-8, `${key} p' at ${phi}`);
      close(shape.ddp(phi), (shape.dp(phi + h) - shape.dp(phi - h)) / (2 * h), 1e-7, `${key} p'' at ${phi}`);
    }
  }
});

test('the contact point is the outermost point in its direction', () => {
  for (const [key, shape] of Object.entries(SHAPES)) {
    const pts = outline(shape, 1440);
    for (let i = 0; i < 24; i++) {
      const phi = (i / 24) * 2 * Math.PI + 0.01;
      const c = contact(shape, phi);
      const n = { x: Math.cos(phi), y: Math.sin(phi) };
      close(c.x * n.x + c.y * n.y, shape.p(phi), 1e-12, `${key} on its tangent line`);
      const far = Math.max(...pts.map((q) => q.x * n.x + q.y * n.y));
      close(far, shape.p(phi), 1e-6, `${key} outermost`);
    }
  }
});

test('the radius of curvature is the arc length per turn of the normal', () => {
  const shape = SHAPES.egg;
  const h = 1e-4;
  for (const phi of [0.3, 1.7, -2.2]) {
    const a = contact(shape, phi - h);
    const b = contact(shape, phi + h);
    close(Math.hypot(b.x - a.x, b.y - a.y) / (2 * h), curvatureRadius(shape, phi), 1e-6, 'radius');
  }
});

test('a disc of radius 6 cm and the ellipse have the expected radii', () => {
  close(SHAPES.disc.p(1.234), 0.06, 1e-15, 'disc');
  close(curvatureRadius(SHAPES.disc, 0.4), 0.06, 1e-15, 'disc curvature');
  // Ellipse with semi-axes a, b: curvature radius b^2/a at the ends of the long axis.
  const a = 0.078;
  const b = 0.048;
  close(curvatureRadius(SHAPES.ellipse, 0), (b * b) / a, 1e-12, 'ellipse end');
  close(curvatureRadius(SHAPES.ellipse, Math.PI / 2), (a * a) / b, 1e-12, 'ellipse side');
});

test('points are pulled inside the outline', () => {
  const shape = SHAPES.disc;
  assert.ok(inside(shape, { x: 0, y: -0.05 }));
  assert.ok(!inside(shape, { x: 0, y: -0.07 }));
  const q = clampInside(shape, { x: 0, y: -0.2 }, 0.004);
  close(q.y, -0.056, 1e-6, 'clamped to the margin');
  assert.deepEqual(clampInside(shape, { x: 0.01, y: 0.01 }), { x: 0.01, y: 0.01 });
});
