import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cut, area, pieceArea, inPiece, nearestOn } from '../src/cut.js';

const square = () => ({
  loops: [[[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, y], i) => ({ x, y, side: 'abcd'[i] }))],
  slits: [],
});
const line = (...points) => points.map(([x, y]) => ({ x, y }));
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);

test('a cut straight across leaves two pieces, the larger one first', () => {
  const pieces = cut(square(), line([3, -1], [3, 11]));
  assert.deepEqual(pieces.map(pieceArea), [70, 30]);
  assert.deepEqual(pieces[1].loops[0].map((p) => p.side).sort(), ['a', 'c', 'cut', 'd']);
});

test('a notch takes a triangle out of one side', () => {
  const [left, scrap] = cut(square(), line([2, -1], [5, 5], [8, -1]));
  near(pieceArea(scrap), 12.5);
  near(pieceArea(left), 87.5);
  assert.equal(left.loops[0].length, 7);
});

test('a cut that stops inside the paper is only a slit, until another meets it', () => {
  const [first, ...rest] = cut(square(), line([2, -1], [5, 5]));
  assert.equal(rest.length, 0);
  assert.equal(first.slits.length, 1);
  assert.equal(first.loops[0].length, 4);
  const [left, scrap] = cut(first, line([8, -1], [4.9, 5.2]));
  assert.ok(scrap);
  near(pieceArea(left) + pieceArea(scrap), 100);
  assert.equal(left.slits.length, 1, 'the end that ran past the first slit is still there');
});

test('a closed line inside the paper leaves a hole, owned by the paper round it', () => {
  const [ring, disc] = cut(square(), line([3, 3], [6, 3], [6, 6], [3, 6], [3, 3]));
  assert.equal(ring.loops.length, 2);
  near(area(ring.loops[1]), -9);
  near(pieceArea(ring), 91);
  near(pieceArea(disc), 9);
  assert.ok(!inPiece(ring, 4, 4));
  assert.ok(inPiece(disc, 4, 4));
});

test('a slit that joins a hole to the edge frees nothing, but a second one does', () => {
  const [ring] = cut(square(), line([3, 3], [6, 3], [6, 6], [3, 6], [3, 3]));
  const [open, ...none] = cut(ring, line([4, -1], [4, 4]));
  assert.equal(none.length, 0);
  assert.equal(open.loops.length, 2);
  const parts = cut(open, line([4, 5], [4, 11]));
  assert.deepEqual(parts.map((p) => p.loops.length), [1, 1]);
  near(pieceArea(parts[0]) + pieceArea(parts[1]), 91);
});

test('a line that crosses itself frees the loop it makes', () => {
  const pieces = cut(square(), line([5, -1], [5, 5], [8, 5], [8, 2], [3, 2], [3, -1]));
  near(pieces.reduce((sum, p) => sum + pieceArea(p), 0), 100);
  assert.equal(pieces.length, 3);
});

test('cutting along an edge, or again along the same line, changes nothing', () => {
  assert.equal(cut(square(), line([-1, 0], [11, 0])).length, 1);
  const path = line([2, -1], [5, 5], [8, -1]);
  const [once] = cut(square(), path);
  const again = cut(once, path);
  assert.equal(again.length, 1);
  assert.deepEqual(again[0], once);
});

test('nearest points stop at the ends of a segment', () => {
  const [p, q] = line([0, 0], [10, 0]);
  assert.equal(nearestOn(p, q, 4, 3).distance, 3);
  assert.equal(nearestOn(p, q, 14, 3).distance, 5);
  assert.equal(nearestOn(p, p, 3, 4).distance, 5);
});

test('of two outlines round a hole, the inner one owns it', () => {
  const box = (lo, hi) => [[lo, lo], [hi, lo], [hi, hi], [lo, hi], [lo, lo]];
  const pieces = cut(square(), line(...box(2, 8), ...box(4, 6)));
  const areas = pieces.map(pieceArea).sort((a, b) => b - a);
  [64, 32, 4].forEach((want, i) => near(areas[i], want));
});
