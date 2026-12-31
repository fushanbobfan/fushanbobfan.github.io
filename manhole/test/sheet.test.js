import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reach, regular, square } from '../src/shape.js';
import { HOLE } from '../src/cover.js';
import { SHEET, sheet } from '../src/sheet.js';

const reaches = (shape) => [-reach(shape, Math.PI), reach(shape, 0), -reach(shape, -Math.PI / 2), reach(shape, Math.PI / 2)];

// Points on a path of straight lines and arcs that run anticlockwise as seen on paper.
function walk(path) {
  const points = [];
  let [x, y] = [0, 0];
  for (const [, name, rest] of path.matchAll(/([MLA])([^MLAZ]*)/g)) {
    const numbers = rest.trim().split(/\s+/).map(Number);
    const [u, v] = numbers.slice(-2);
    if (name === 'A') {
      const [r, , , big, sweep] = numbers;
      assert.deepEqual([big, sweep], [0, 0]);
      const [dx, dy] = [u - x, v - y];
      const far = Math.hypot(dx, dy);
      const up = Math.sqrt(Math.max(0, r * r - (far * far) / 4)) / far;
      // With the sweep flag 0 the middle lies to the left of the way there.
      const [cx, cy] = [(x + u) / 2 + up * dy, (y + v) / 2 - up * dx];
      const from = Math.atan2(y - cy, x - cx);
      const by = -2 * Math.asin(Math.min(1, far / (2 * r)));
      for (let i = 1; i <= 40; i += 1) points.push([cx + r * Math.cos(from + (by * i) / 40), cy + r * Math.sin(from + (by * i) / 40)]);
    } else {
      points.push([u, v]);
    }
    [x, y] = [u, v];
  }
  return points;
}

test('the cover is 8 cm wide and the hole 5% less, and both fit on the page', () => {
  for (const shape of [regular(3), regular(5, 0.3), regular(7, 0.5), square()]) {
    const paths = [...sheet(shape, reaches(shape)).matchAll(/ d="(M[^"]*Z)"/g)].map((match) => walk(match[1]));
    assert.equal(paths.length, 2);
    paths.forEach((points, i) => {
      for (const way of shape.again ? [0, 0.4, 1, 1.7, 2.5] : [0]) {
        const spans = points.map(([x, y]) => x * Math.cos(way) + y * Math.sin(way));
        const wide = Math.max(...spans) - Math.min(...spans);
        assert.ok(Math.abs(wide - SHEET.wide * (i ? HOLE : 1)) < 0.01, `${wide}`);
      }
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      assert.ok(Math.min(...xs) >= (i ? 9 : 0.4) && Math.max(...xs) <= (i ? 17.6 : 9));
      assert.ok(Math.min(...ys) > 0.5 && Math.max(...ys) < 9.6);
    });
  }
});
