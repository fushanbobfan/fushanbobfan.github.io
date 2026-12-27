import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, STEP, TURN, WHEELS, radiusAt, wheelOf } from '../src/wheel.js';
import { ROADS, wheelFor } from '../src/shapes.js';
import { follow, isTwin, jams, overlapAt, partnerFor, partnerRadius, speedAt } from '../src/gears.js';

const near = (a, b, slack, note) => assert.ok(Math.abs(a - b) <= slack, `${note ?? ''} ${a} is not ${b}`);

test('one turn of any wheel takes its partner an exact share of the way round', () => {
  for (const key of Object.keys(WHEELS)) {
    for (const laps of [1, 2, 3]) {
      const pair = partnerFor(wheelOf(key), laps);
      near(pair.turned[N], TURN / laps, 1e-4, `${key} ${laps}`);
      near(follow(pair, 5 * TURN) * laps, 5 * TURN, 1e-9);
    }
  }
});

test('the rims always meet between the axles, and go by at the same speed', () => {
  const pair = partnerFor(wheelOf('square'), 2);
  for (let angle = -7; angle < 9; angle += 0.37) {
    const r = radiusAt(pair.wheel, angle);
    const facing = follow(pair, angle);
    near(partnerRadius(pair, facing), pair.gap - r, 1e-4);
    const pace = (follow(pair, angle + 1e-3) - follow(pair, angle - 1e-3)) / 2e-3;
    near(pace * (pair.gap - r), r, 0.01);
    near(speedAt(pair, angle), pace, 0.01);
  }
});

test('an ellipse about its focus drives its twin, a long axis away', () => {
  const ellipse = wheelOf('focus');
  const pair = partnerFor(ellipse, 1);
  near(pair.gap, ellipse[0] + ellipse[N / 2], 1e-3);
  assert.ok(isTwin(pair));
  assert.ok(!isTwin(partnerFor(ellipse, 2)));
  assert.ok(!isTwin(partnerFor(wheelOf('square'), 1)));
  assert.ok(isTwin(partnerFor(wheelOf('round'), 1)));
});

test('wheels for waves and zigzags are their own partners, and those for humps and hollows are not', () => {
  for (const shape of Object.keys(ROADS)) {
    for (const [bumps, steep] of [[1, 0.3], [4, 0.25], [8, 0.02]]) {
      assert.equal(isTwin(partnerFor(wheelFor(shape, bumps, steep), 1)), ['waves', 'zigzag'].includes(shape), `${shape} ${bumps}`);
    }
  }
});

test('only the triangle jams against its partner', () => {
  const stuck = Object.keys(WHEELS).filter((key) => jams(partnerFor(wheelOf(key), 1)));
  assert.deepEqual(stuck, ['triangle']);
});

test('the overlap found lies inside both rims', () => {
  const pair = partnerFor(wheelOf('triangle'), 1);
  const angle = 208 * STEP;
  const { depth, angle: ahead } = overlapAt(pair, angle);
  assert.ok(depth > 0.01);
  const r = radiusAt(pair.wheel, angle + ahead);
  const [across, up] = [pair.gap - r * Math.cos(ahead), r * Math.sin(ahead)];
  assert.ok(Math.hypot(across, up) < partnerRadius(pair, follow(pair, angle) + Math.atan2(up, across)));
  // It is a corner of the triangle that is caught.
  near(((angle + ahead) / TURN) * 6, 1, 1e-6);
});
