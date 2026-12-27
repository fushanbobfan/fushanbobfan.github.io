import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ECCENTRICITY, N, TURN, WHEELS, radiusAt, rimLengths, wheelOf } from '../src/wheel.js';
import { depthAt, flatFor, heights, roadFor, turnAt } from '../src/road.js';

const near = (a, b, slack, note) => assert.ok(Math.abs(a - b) <= slack, `${note ?? ''} ${a} is not ${b}`);

test('each stretch of road is as long as the rim that rolls over it', () => {
  for (const key of Object.keys(WHEELS)) {
    const wheel = wheelOf(key);
    const road = roadFor(wheel);
    const rim = rimLengths(wheel);
    let along = 0;
    for (let i = 0; i < N; i += 1) {
      along += Math.hypot(road.x[i + 1] - road.x[i], wheel[(i + 1) % N] - wheel[i]);
      near(along, rim[i + 1], 1e-4, key);
    }
  }
});

test('under a flat side the road is an upside-down catenary', () => {
  for (const key of ['triangle', 'square', 'pentagon', 'hexagon']) {
    const wheel = wheelOf(key);
    const road = roadFor(wheel);
    const flat = wheel[0];
    const half = N / 2 / WHEELS[key].sides;
    for (let i = 0; i <= half; i += 6) near(wheel[i], flat * Math.cosh(road.x[i] / flat), 1e-4, key);
  }
});

test('humps meet at the angle of the corner that drops between them', () => {
  for (const key of ['triangle', 'square', 'pentagon', 'hexagon']) {
    const { sides } = WHEELS[key];
    const wheel = wheelOf(key);
    const { x } = roadFor(wheel);
    const corner = N / 2 / sides;
    const slope = Math.atan2(wheel[corner] - wheel[corner - 1], x[corner] - x[corner - 1]);
    near(Math.PI - 2 * slope, Math.PI * (1 - 2 / sides), 0.01, key);
  }
});

test('an ellipse about its focus wants a pure sine wave', () => {
  const wheel = wheelOf('focus');
  const road = roadFor(wheel);
  const long = (wheel[0] + wheel[N / 2]) / 2;
  const short = long * Math.sqrt(1 - ECCENTRICITY ** 2);
  near(road.length, TURN * short, 1e-4);
  for (let i = 0; i < N; i += 13) {
    near(wheel[i], long * (1 - ECCENTRICITY * Math.cos(road.x[i] / short)), 1e-4);
  }
});

test('distance and turn read back into each other over many turns', () => {
  const road = roadFor(wheelOf('square'));
  near(turnAt(road, 0), 0, 1e-12);
  near(turnAt(road, 3 * road.length), 3 * TURN, 1e-9);
  near(turnAt(road, road.x[100] - 2 * road.length), 100 * (TURN / N) - 2 * TURN, 1e-9);
  near(depthAt(road, road.x[N / 8] + road.length), wheelOf('square')[N / 8], 1e-9);
});

test('on flat ground a square tips over its corners and a round wheel stays level', () => {
  const square = wheelOf('square');
  const height = heights(square);
  for (let i = 0; i <= N / 8; i += 5) near(height[i], square[N / 8] * Math.cos((N / 8 - i) * (TURN / N)), 1e-9);
  assert.ok(heights(wheelOf('round')).every((h) => Math.abs(h - 1) < 1e-4));
  // Four sides end to end.
  near(flatFor(square).length, TURN, 1e-4);
});

test('a convex wheel covers its own rim on flat ground, however its axle is placed', () => {
  for (const key of ['triangle', 'oval', 'focus', 'offset']) near(flatFor(wheelOf(key)).length, TURN, 1e-3, key);
  // A clover bridges its hollows, so a turn takes it less far than its rim is long.
  assert.ok(flatFor(wheelOf('clover')).length < TURN - 0.05);
  assert.ok(radiusAt(wheelOf('clover'), 0) < heights(wheelOf('clover'))[0]);
});
