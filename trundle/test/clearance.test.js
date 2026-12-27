import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, TURN, WHEELS, sample, trim, wheelOf } from '../src/wheel.js';
import { roadFor } from '../src/road.js';
import { ROADS, wheelFor } from '../src/shapes.js';
import { TOUCH, cutAt, deepestCut } from '../src/clearance.js';

const cut = (wheel) => deepestCut(wheel, roadFor(wheel));

test('of the listed wheels only the triangle runs into its own road', () => {
  const stuck = Object.keys(WHEELS).filter((key) => cut(wheelOf(key)).depth > TOUCH);
  assert.deepEqual(stuck, ['triangle']);
});

test('the triangle is caught where the catenaries say it should be', () => {
  // With the side a distance a from the axle, the corner b past the lowest point stands at
  // 2 a cos b, and the next hump lies a cosh(...) below the axle's line there.
  const a = wheelOf('triangle')[0];
  const cusp = Math.asinh(Math.sqrt(3));
  let worst = 0;
  for (let b = 0; b < Math.PI / 3; b += 1e-4) {
    const past = Math.asinh(Math.tan(Math.PI / 3 - b)) + 2 * Math.sin(b) - cusp;
    worst = Math.max(worst, a * (2 * Math.cos(b) - Math.cosh(cusp - past)));
  }
  assert.ok(Math.abs(cut(wheelOf('triangle')).depth - worst) < 1e-3);
});

test('a thin spiky star collides, and turning a wheel round its axle changes nothing', () => {
  const star = (shift) => trim(sample((a) => 1 / (1 + 2.2 * Math.abs(Math.sin(2.5 * (a + shift))))));
  assert.ok(cut(star(0)).depth > 0.05);
  assert.ok(Math.abs(cut(star(0)).depth - cut(star(TURN / 36)).depth) < 2e-3);
});

test('a triangle’s corner is caught going into its dip and coming out, but not at the bottom', () => {
  const wheel = wheelOf('triangle');
  const road = roadFor(wheel);
  const corner = TURN / 6;
  const at = (turn) => cutAt(wheel, road, road.x[Math.round((turn / TURN) * N)], turn);
  const lean = TURN / 15;
  for (const side of [-1, 1]) {
    const { depth, angle } = at(corner + side * lean);
    assert.ok(depth > 0.05);
    // What is caught is the corner itself.
    assert.ok(Math.abs(corner + side * lean + angle - corner) < 1e-9);
  }
  assert.ok(at(corner).depth < TOUCH);
});

test('of the roads to choose from, only steep round humps catch their wheel', () => {
  for (const shape of Object.keys(ROADS)) {
    for (const bumps of [1, 4, 8]) {
      assert.ok(cut(wheelFor(shape, bumps, 0.33)).depth < TOUCH, `${shape} ${bumps}`);
      assert.equal(cut(wheelFor(shape, bumps, 0.4)).depth > TOUCH, shape === 'humps', `${shape} ${bumps}`);
    }
  }
});
