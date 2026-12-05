import { test } from 'node:test';
import assert from 'node:assert/strict';
import { area, signedArea, centroid, rotate, clipBelow, crossings, bounds } from '../src/geometry.js';

const square = [[0, 0], [2, 0], [2, 2], [0, 2]];
const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('area and its sign follow the direction of the outline', () => {
  close(signedArea(square), 4);
  close(signedArea([...square].reverse()), -4);
  close(area([...square].reverse()), 4);
});

test('centroid of a square, a triangle and an L', () => {
  assert.deepEqual(centroid(square), [1, 1]);
  const [tx, ty] = centroid([[0, 0], [3, 0], [0, 3]]);
  close(tx, 1);
  close(ty, 1);
  // An L of two unit-width bars: a 3x1 bar and a 1x2 bar on top of its left end.
  const [lx, ly] = centroid([[0, 0], [3, 0], [3, 1], [1, 1], [1, 3], [0, 3]]);
  close(lx, (3 * 1.5 + 2 * 0.5) / 5);
  close(ly, (3 * 0.5 + 2 * 2) / 5);
  assert.equal(centroid([[0, 0], [1, 1], [2, 2]]), null);
});

test('rotation keeps the area and carries the centroid round', () => {
  const turned = rotate(square, 0.7, [5, -1]);
  close(area(turned), 4);
  const [cx, cy] = centroid(turned);
  const [ex, ey] = rotate([[1, 1]], 0.7, [5, -1])[0];
  close(cx, ex);
  close(cy, ey);
  const [qx, qy] = rotate([[1, 0]], Math.PI / 2)[0];
  close(qx, 0);
  close(qy, 1);
});

test('clipping below a line keeps the right part', () => {
  const lower = clipBelow(square, 0.5);
  close(area(lower), 1);
  close(centroid(lower)[1], 0.25);
  assert.equal(clipBelow(square, -1).length, 0);
  close(area(clipBelow(square, 3)), 4);
  // A tilted square: the part below its centre is half.
  const diamond = rotate(square, Math.PI / 4, [1, 1]);
  close(area(clipBelow(diamond, 1)), 2);
});

test('clipping a U shape below its notch gives both legs', () => {
  const u = [[0, 0], [1, 0], [1, 2], [2, 2], [2, 0], [3, 0], [3, 3], [0, 3]];
  const legs = clipBelow(u, 1);
  close(area(legs), 2);
  const [cx, cy] = centroid(legs);
  close(cx, 1.5);
  close(cy, 0.5);
});

test('crossings pair up into the stretches inside', () => {
  const u = [[0, 0], [1, 0], [1, 2], [2, 2], [2, 0], [3, 0], [3, 3], [0, 3]];
  assert.deepEqual(crossings(u, 1), [0, 1, 2, 3]);
  assert.deepEqual(crossings(u, 2.5), [0, 3]);
  // A vertex exactly on the line is counted once.
  assert.deepEqual(crossings([[0, 0], [2, 1], [0, 2], [-2, 1]], 1), [-2, 2]);
  assert.deepEqual(bounds(u), { minX: 0, maxX: 3, minY: 0, maxY: 3 });
});
