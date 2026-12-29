import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PEN, PICTURES, fine, outlines, round } from '../src/shapes.js';
import { RISE, smear } from '../src/optics.js';

const area = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + (x * ny - nx * y) / 2;
}, 0);

test('cutting an outline finer keeps its corners and its area', () => {
  const corners = [[0, 0], [1, 0.1], [0.3, 0.9]];
  const cut = fine(corners);
  assert.ok(Math.abs(area(cut) - area(corners)) < 1e-12);
  for (const corner of corners) assert.ok(cut.some(([x, y]) => x === corner[0] && y === corner[1]));
  cut.forEach(([x, y], i) => {
    const [nx, ny] = cut[(i + 1) % cut.length];
    assert.ok(Math.hypot(nx - x, ny - y) < 0.0201);
  });
});

test('a stroke is as wide as its pen, with round ends', () => {
  const [end, start, bar] = outlines({ points: [[0.2, 0.2], [0.8, 0.2]], colour: 'x' });
  assert.ok(Math.abs(Math.abs(area(bar)) - 0.6 * PEN) < 1e-12);
  assert.ok(Math.max(...start.map(([x]) => x)) - 0.8 <= PEN / 2 + 1e-12);
  assert.ok(Math.min(...end.map(([x]) => x)) >= 0.2 - PEN / 2 - 1e-12);
});

test('the parts of a stroke run the same way round, before and after bending', () => {
  const zigzag = outlines({ points: [[0.2, 0.2], [0.8, 0.9], [0.1, 0.9], [0.6, 0.1]], colour: 'x' });
  assert.equal(zigzag.length, 7);
  const bent = zigzag.map((part) => part.map(([u, v]) => { const { x, y } = smear(u, v, 3); return [x, y]; }));
  for (const parts of [zigzag, bent]) assert.equal(new Set(parts.map((part) => Math.sign(area(part)))).size, 1);
});

test('a tap leaves a dot', () => {
  assert.equal(outlines({ points: [[0.5, 0.5]], colour: 'x' }).length, 1);
  assert.equal(outlines({ points: [[0.5, 0.5], [0.5, 0.5]], colour: 'x' }).length, 2);
});

test('an arc runs from its first angle to its last', () => {
  const arc = round(0, 0, 1, 2, 90, 180, 10);
  assert.equal(arc.length, 11);
  assert.ok(Math.abs(arc[0][1] - 2) < 1e-12 && Math.abs(arc[10][0] + 1) < 1e-12);
});

test('every picture stays inside its frame', () => {
  for (const { name, shapes } of Object.values(PICTURES)) {
    for (const [u, v] of shapes.flatMap(outlines).flat()) {
      assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= RISE, `${name}: ${u}, ${v}`);
    }
    assert.ok(shapes.every(({ colour }) => /^#/.test(colour)), name);
  }
});
