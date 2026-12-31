import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TURN, evenShape, evenTurns, outline, regular } from '../src/shape.js';
import { shuffle } from '../src/own.js';
import { bit, left, seat, share } from '../src/drill.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const turns = Array.from({ length: 90 }, (_, i) => i * 0.0705);

test('the bit touches all four sides at every angle', () => {
  for (const shape of [regular(3), regular(5, 0.2), regular(7)]) {
    const points = outline(shape, 0.002);
    for (const turned of turns) {
      const now = bit(points, shape, turned);
      for (const axis of [0, 1]) {
        const values = now.map((point) => point[axis]);
        near(Math.min(...values), 0, 1e-5);
        near(Math.max(...values), 1, 1e-5);
      }
    }
  }
});

test('three sharp corners cut 98.77% of the square, and a round bit 78.54%', () => {
  near(share(regular(3)), 2 * Math.sqrt(3) + Math.PI / 6 - 3, 1e-4);
  near(share(regular(3, 0.5)), Math.PI / 4, 1e-4);
});

test('a bit with many corners has cut all it ever will after a turn from one corner to the next', () => {
  for (const corners of [3, 5, 7, 9]) {
    const shape = regular(corners);
    // All four corners of the square, each as deep as the lower left one after a quarter turn more.
    const once = [0, 1, 2, 3].map((quarter) => left(shape, (quarter * TURN) / 4, (quarter * TURN) / 4 + TURN / corners));
    const all = left(shape);
    for (const depth of once) depth.forEach((value, i) => near(value, all[i], 2e-3));
  }
});

test('the middle goes round once for every corner, against the bit with 3 and 7, with it with 5', () => {
  for (const corners of [3, 5, 7]) {
    const shape = regular(corners);
    let wound = 0;
    let last = null;
    for (let i = 0; i <= 3600; i += 1) {
      const { x, y } = seat(shape, (i * TURN) / 3600);
      const angle = Math.atan2(y - 0.5, x - 0.5);
      if (last !== null) wound += Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
      last = angle;
    }
    near(wound / TURN, corners === 5 ? -corners : corners);
  }
});

test('more corners cut less', () => {
  const shares = [3, 5, 7, 9].map((corners) => share(regular(corners)));
  [0.9877, 0.8793, 0.8229, 0.8118].forEach((known, i) => near(shares[i], known, 2e-4));
});

test('an uneven bit is only done after a whole turn', () => {
  const shape = evenShape(shuffle(evenTurns(5), () => 0.8));
  near(shape.again, TURN);
  near(regular(5).again, TURN / 5);
  const sum = (depth) => depth.reduce((total, value) => total + value, 0) / depth.length;
  assert.ok(sum(left(shape, 0, TURN / 5)) > sum(left(shape)) + 1e-3);
});
