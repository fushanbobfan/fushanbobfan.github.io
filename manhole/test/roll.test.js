import { test } from 'node:test';
import assert from 'node:assert/strict';
import { along, edge, outline, regular, square, width } from '../src/shape.js';
import { ROLL } from '../src/draw.js';
import { MOST, carry, roll, swing, turnedFor } from '../src/roll.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const turns = Array.from({ length: 400 }, (_, i) => -3.2 + i * 0.0161);
const shapes = [regular(3), regular(5, 0.2), regular(7, 0.5), square()];

test('nothing has moved before the first turn', () => {
  for (const shape of shapes) {
    const { x, plank } = roll(shape, 0);
    near(x, 0);
    near(plank, 0);
  }
});

test('the roller rests on the ground and touches the plank', () => {
  for (const shape of shapes) {
    const points = outline(shape, 0.002);
    for (const turned of turns.filter((_, i) => i % 20 === 0)) {
      const spot = roll(shape, turned);
      const heights = points.map((point) => carry(point, spot, turned)[1]);
      near(Math.min(...heights), 0, 1e-5);
      near(Math.max(...heights), spot.top, 1e-5);
    }
  }
});

test('a plank on even rollers keeps its height and moves as on round ones', () => {
  for (const shape of shapes.slice(0, 3)) {
    for (const turned of turns) {
      const { top, plank } = roll(shape, turned);
      near(top, 1);
      near(plank, turned);
    }
  }
});

test('a plank on square rollers rises by 41 percent of a side', () => {
  const tops = turns.map((turned) => roll(square(), turned).top);
  near(Math.max(...tops), Math.SQRT2, 1e-3);
  near(Math.min(...tops), 1, 1e-2);
});

test('the plank moves by the width of the roller for every radian', () => {
  const by = 1e-5;
  for (const turned of turns) {
    const speed = (roll(square(), turned + by).plank - roll(square(), turned - by).plank) / (2 * by);
    near(speed, width(square(), turned - Math.PI / 2), 1e-4);
  }
});

test('the point on the ground does not slip', () => {
  const by = 1e-6;
  for (const shape of shapes.slice(0, 3)) {
    const start = edge(shape, -Math.PI / 2)[0];
    for (const turned of turns) {
      const spot = roll(shape, turned);
      // As much of the edge has touched the ground as the ground is long.
      const ground = start + along(shape, turned - Math.PI / 2) - along(shape, -Math.PI / 2);
      const point = edge(shape, turned - Math.PI / 2);
      near(carry(point, spot, turned)[0], ground);
      const later = carry(point, roll(shape, turned + by), turned + by);
      near(later[0], ground, 1e-9);
      near(later[1], 0, 1e-9);
    }
  }
});

test('the plank can be put where it is dragged', () => {
  for (const shape of shapes) {
    for (const turned of [-1.5, -0.7, 0, 1.2]) near(turnedFor(shape, roll(shape, turned).plank), turned, 1e-8);
    near(turnedFor(shape, 99), MOST);
    near(turnedFor(shape, -99), -MOST);
  }
});

test('the swing starts from where the plank is and stays within a quarter turn', () => {
  for (const from of [-MOST, -1, 0, 1.3, MOST]) near(swing(0, from), from);
  for (let i = 0; i < 600; i += 1) assert.ok(Math.abs(swing(i / 60, 1)) <= MOST);
});

test('the plank rests on both rollers with its middle between them', () => {
  const half = ROLL.apart / 2;
  for (const shape of shapes) {
    for (let i = -50; i <= 50; i += 1) {
      const { x, plank } = roll(shape, (i / 50) * MOST);
      const lag = Math.abs(plank - x) * ROLL.scale;
      assert.ok(lag < half && lag + half < ROLL.plank / 2, `${lag}`);
    }
  }
});

test('the middle goes up and down less with more corners', () => {
  const ride = (shape) => {
    const heights = turns.map((turned) => roll(shape, turned).y);
    return Math.max(...heights) - Math.min(...heights);
  };
  const rides = [3, 5, 7, 9].map((corners) => ride(regular(corners)));
  rides.slice(1).forEach((value, i) => assert.ok(value < rides[i], rides.join()));
  near(ride(regular(3, 0.5)), 0);
});
