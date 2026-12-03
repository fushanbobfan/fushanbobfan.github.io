import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARM_FROUDES, armAngle, biggestDrop, inverseFit } from '../src/arms.js';
import { refinePeak, ridgeProfile } from '../src/ridge.js';
import { armsText } from '../src/story.js';
import { G, viewLength } from '../src/wave.js';

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('the chart runs from Froude number 0.5 to 3 in steps of 0.1', () => {
  assert.equal(ARM_FROUDES.length, 26);
  assert.equal(ARM_FROUDES[0], 0.5);
  assert.equal(ARM_FROUDES.at(-1), 3);
  assert.equal(ARM_FROUDES[9], 1.4);
});

test('a parabola through three samples finds the true top', () => {
  const angles = [10, 10.5, 11, 11.5];
  const energy = angles.map((a) => 5 - (a - 10.8) ** 2);
  close(refinePeak(angles, energy, 2), 10.8, 1e-9);
  assert.equal(refinePeak(angles, energy, 0), 10); // no neighbour on one side
  assert.equal(refinePeak([1, 2, 3], [1, 1, 1], 1), 2); // flat: no top to find
});

test('the refined peak stays within half a step of the brightest sample', () => {
  const p = ridgeProfile(8, 2);
  assert.ok(Math.abs(p.peak - p.brightest) <= 0.25 + 1e-12);
});

test('the arm angle is the same for any hull at the same Froude number', () => {
  const L = 25;
  const U = 2 * Math.sqrt(G * L);
  const direct = ridgeProfile(U, L, { pixel: viewLength(U, L, 480) / 480 }).peak;
  close(armAngle(2), direct, 1e-9);
});

test('the fit uses only the fast points and recovers a / Fr exactly', () => {
  const points = [0.5, 1, 1.5, 2, 3].map((froude) => ({ froude, angle: froude < 1.5 ? 18 : 18 / froude }));
  close(inverseFit(points), 18, 1e-12);
  // Off the curve it is the least-squares a: sum(angle/Fr) / sum(1/Fr^2) = 9 / (5/9) = 16.2.
  close(inverseFit([{ froude: 1.5, angle: 12 }, { froude: 3, angle: 3 }]), 16.2, 1e-12);
  assert.ok(Number.isNaN(inverseFit([{ froude: 1, angle: 18 }])));
});

test('the biggest drop is found between its two speeds', () => {
  const points = [{ froude: 1.2, angle: 17.2 }, { froude: 1.3, angle: 16.9 }, { froude: 1.4, angle: 12.8 }, { froude: 1.5, angle: 12.4 }];
  const drop = biggestDrop(points);
  assert.equal(drop.from, 1.3);
  assert.equal(drop.to, 1.4);
  close(drop.drop, 4.1, 1e-9);
});

test('the sentence reads its numbers off the points', () => {
  const points = [{ froude: 0.5, angle: 17.36 }, { froude: 1.3, angle: 16.9 }, { froude: 1.4, angle: 12.8 }, { froude: 1.5, angle: 12.4 }];
  const text = armsText(points, 17.8, biggestDrop(points));
  assert.match(text, /Up to a Froude number of 1\.3 the bright arms stay between 16\.9° and 17\.4°/);
  assert.match(text, /Between 1\.3 and 1\.4 they jump in by 4\.1°/);
  assert.match(text, /roughly as 18° divided by the Froude number\./);
  assert.equal(armsText([], NaN, null), '');
});

test('in this model the arms hold near the edge, then jump in and close as about 18°/Fr', () => {
  const points = [0.7, 1.2, 1.3, 1.4, 1.5].map((froude) => ({ froude, angle: armAngle(froude) }));
  assert.ok(points[0].angle > 17 && points[2].angle > 16.5, 'slow and moderate boats sit near the edge');
  const drop = biggestDrop(points);
  assert.equal(drop.from, 1.3);
  assert.ok(drop.drop > 3);
  close(armAngle(3) * 3, 17.8, 1.5);
});
