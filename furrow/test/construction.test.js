import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crestCircle, energyCircle, seenAngle, tangentAngle, wavePoints } from '../src/construction.js';
import { KELVIN, rayAngle } from '../src/wave.js';

const close = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const onCircle = ([x, y], c) => close(Math.hypot(x - c.cx, y - c.cy), c.r, 1e-12);

test('every crest from P lies on the circle with diameter PB', () => {
  for (const theta of [0, 0.3, 0.9, 1.4]) onCircle(wavePoints(7, theta).crest, crestCircle(7));
});

test('every energy point lies on the small circle, 3d/4 behind the boat with radius d/4', () => {
  for (const theta of [0, 0.3, 0.9, 1.4]) onCircle(wavePoints(7, theta).energy, energyCircle(7));
});

test('the wave square across the track has its crest at the boat', () => {
  const { crest, energy } = wavePoints(5, 0);
  close(crest[0], 0);
  close(crest[1], 0);
  close(energy[0], 2.5);
});

test('the tangent lines from the boat make the Kelvin angle', () => {
  close(tangentAngle(), KELVIN);
});

test('the boat sees each energy point along the ray of the wave sum', () => {
  for (const theta of [0.1, 0.6155, 1, 1.3]) close(seenAngle(3, theta), rayAngle(theta), 1e-12);
});

test('the angle seen does not depend on how far back P is', () => {
  close(seenAngle(1, 0.7), seenAngle(40, 0.7));
});
