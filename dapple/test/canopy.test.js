import { test } from 'node:test';
import assert from 'node:assert/strict';
import { random, makeCanopy, floor, openShare, countSpots, CANOPY_GRID } from '../src/canopy.js';
import { measure, visibleShare } from '../src/optics.js';

test('the random numbers repeat for a seed and stay in [0, 1)', () => {
  const a = random(3), b = random(3), c = random(4);
  const xs = Array.from({ length: 1000 }, a);
  assert.deepEqual(xs.slice(0, 5), Array.from({ length: 5 }, b));
  assert.notEqual(xs[0], c());
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('a canopy is mostly leaves, the same for a seed, and clear of its edge', () => {
  const mask = makeCanopy({ seed: 7 });
  assert.equal(mask.length, CANOPY_GRID * CANOPY_GRID);
  const share = openShare(mask);
  assert.ok(share > 0.005 && share < 0.05, `${share}`);
  assert.deepEqual(makeCanopy({ seed: 7 }), mask);
  assert.notDeepEqual(makeCanopy({ seed: 8 }), mask);
  const n = CANOPY_GRID;
  for (let k = 0; k < n; k++) {
    assert.equal(mask[k], 0);
    assert.equal(mask[(n - 1) * n + k], 0);
    assert.equal(mask[k * n], 0);
  }
});

const mask = makeCanopy({ seed: 7 });

test('the floor gets the canopy\'s open share of sunlight on average, at any height, Sun or eclipse', () => {
  const share = openShare(mask);
  for (const [height, elevation, eclipse] of [[0.3, 90, 0], [10, 60, 0], [20, 15, 0], [12, 70, 0.6]]) {
    const r = floor({ mask, width: 1, height, elevation, eclipse, m: 120 });
    const mean = measure(r).total;
    assert.ok(Math.abs(mean - share * visibleShare(eclipse)) < 2e-3 * share, `${height} ${elevation} ${eclipse}: ${mean}`);
  }
});

test('close under the leaves the spots are the gaps in full sunlight; high up they are dim', () => {
  const low = floor({ mask, width: 1, height: 0.2, elevation: 90, m: 120 });
  const high = floor({ mask, width: 1, height: 15, elevation: 90, m: 120 });
  assert.ok(measure(low).peak > 0.99);
  assert.ok(measure(high).peak < 0.5);
  assert.ok(countSpots(low) >= 20, `${countSpots(low)}`);
});

test('spot counting joins pixels across the repeating edges', () => {
  const m = 10;
  const light = new Float64Array(m * m);
  light[5 * m + 0] = 1;
  light[5 * m + 9] = 1;
  light[2 * m + 2] = 1;
  assert.equal(countSpots({ light, m }), 2);
  assert.equal(countSpots({ light: new Float64Array(m * m), m }), 0);
});

test('a very low Sun, whose picture is taller than the floor, still gets the brightest spot right', () => {
  // Reference: the same floor with the Sun's picture sampled at two rows per
  // pixel and no averaging, which gives 0.00738.
  const r = floor({ mask, width: 1, height: 20, elevation: 10, eclipse: 0.6, m: 160 });
  const peak = measure(r).peak;
  assert.ok(Math.abs(peak - 0.00738) < 0.03 * 0.00738, `${peak}`);
});
