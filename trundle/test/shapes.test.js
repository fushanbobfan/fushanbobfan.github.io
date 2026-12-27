import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, TURN, wheelOf } from '../src/wheel.js';
import { roadFor } from '../src/road.js';
import { ROADS, wheelFor } from '../src/shapes.js';

const near = (a, b, slack, note) => assert.ok(Math.abs(a - b) <= slack, `${note ?? ''} ${a} is not ${b}`);
const BUMPS = [1, 2, 3, 4, 5, 6, 8];

for (const [shape, { height }] of Object.entries(ROADS)) {
  test(`the wheel for ${shape} asks for ${shape} back`, () => {
    for (const bumps of BUMPS) {
      for (const steep of [0.05, 0.4]) {
        const wheel = wheelFor(shape, bumps, steep);
        const road = roadFor(wheel);
        const long = road.length / bumps;
        for (let i = 0; i < N; i += 7) {
          const u = (road.x[i] / long) % 1;
          near(wheel[i] - wheel[0], steep * long * (1 - height(u)), 0.004, `${bumps} ${steep} ${i}:`);
        }
      }
    }
  });
}

test('one wave a turn needs an ellipse held at its focus', () => {
  const given = wheelOf('focus');
  const steep = (given[N / 2] - given[0]) / roadFor(given).length;
  wheelFor('waves', 1, steep).forEach((r, i) => near(r, given[i], 1e-3));
});

test('a straight slope needs a logarithmic spiral', () => {
  const steep = 0.3;
  const wheel = wheelFor('zigzag', 4, steep);
  // The radius grows by the slope of the road for every radian.
  for (let i = 0; i <= N / 8; i += 4) near(Math.log(wheel[i] / wheel[0]), 2 * steep * i * (TURN / N), 1e-3);
});
