import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TURN, along, edge, evenShape, middle, outline, regular, square, width } from '../src/shape.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const ways = Array.from({ length: 721 }, (_, i) => -4 + i * 0.0173);
// Three corners, a rounded five, and a lopsided five: its turns were chosen so that it closes.
const lopsided = (() => {
  const [a, b, c] = [0, 0.5, 1.3];
  // u(a) - u(b) + u(c) = u(d) - u(e), solved for the two unit vectors.
  const x = Math.cos(a) - Math.cos(b) + Math.cos(c);
  const y = Math.sin(a) - Math.sin(b) + Math.sin(c);
  const [mid, half] = [Math.atan2(y, x), Math.asin(Math.hypot(x, y) / 2)];
  return [a, b, c, mid + Math.PI / 2 - half, mid + Math.PI / 2 + half];
})();

test('every shape but the square is one width across in every direction', () => {
  for (const corners of [3, 5, 7, 9]) {
    for (const round of [0, 0.2, 0.5]) {
      const shape = regular(corners, round);
      for (const way of ways) near(width(shape, way), 1);
    }
  }
  for (const way of ways) near(width(square(), way), Math.abs(Math.cos(way)) + Math.abs(Math.sin(way)));
});

test('a lopsided shape is as even as the rest, and closes', () => {
  assert.ok(lopsided.every((turn, i) => i === 0 || turn > lopsided[i - 1]) && lopsided[4] < Math.PI, lopsided.join());
  for (const round of [0, 0.3]) {
    const shape = evenShape(lopsided, round);
    for (const way of ways) near(width(shape, way), 1);
    shape.arcs.forEach((arc, i) => {
      const next = shape.arcs[(i + 1) % shape.arcs.length];
      near(arc.x + arc.r * Math.cos(arc.to), next.x + next.r * Math.cos(arc.to));
      near(arc.y + arc.r * Math.sin(arc.to), next.y + next.r * Math.sin(arc.to));
    });
    near(shape.length, Math.PI);
  }
});

test('widths read off the drawn points agree', () => {
  const points = outline(regular(5, 0.1), 0.002);
  for (const way of ways.slice(0, 100)) {
    const spans = points.map(([x, y]) => x * Math.cos(way) + y * Math.sin(way));
    near(Math.max(...spans) - Math.min(...spans), 1, 1e-5);
  }
});

test('the edge is as long as a circle, and the area is known for three corners', () => {
  for (const corners of [3, 5, 9]) near(regular(corners, 0.15).length, Math.PI);
  near(regular(3).area, (Math.PI - Math.sqrt(3)) / 2);
  near(regular(7, 0.5).area, Math.PI / 4);
  near(square().area, 1);
  near(square().length, 4);
});

test('area and length agree with the drawn points', () => {
  for (const shape of [regular(3, 0.2), regular(5), square(), evenShape(lopsided, 0.1)]) {
    const points = outline(shape, 0.001);
    let [area, length] = [0, 0];
    points.forEach(([x, y], i) => {
      const [u, v] = points[(i + 1) % points.length];
      area += (x * v - u * y) / 2;
      length += Math.hypot(u - x, v - y);
    });
    near(area, shape.area, 1e-6);
    near(length, shape.length, 1e-6);
    near(Math.hypot(...middle(points)), 0, 1e-6);
  }
});

test('the length along the edge grows by one round each turn', () => {
  for (const shape of [regular(3), square()]) {
    for (const way of ways) near(along(shape, way + TURN) - along(shape, way), shape.length);
  }
});

test('three corners have one on top', () => {
  const [x, y] = edge(regular(3), Math.PI / 2);
  near(x, 0, 1e-6);
  near(y, 1 / Math.sqrt(3), 1e-6);
});
