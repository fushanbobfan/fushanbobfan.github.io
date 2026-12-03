import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ridgeProfile } from '../src/ridge.js';
import { G, KELVIN, transverseWavelength, viewLength } from '../src/wave.js';

const L = 10;
const atFroude = (Fr) => ridgeProfile(Fr * Math.sqrt(G * L), L);
const kelvinDeg = (KELVIN * 180) / Math.PI;

test('at a moderate speed the bright arms sit just inside the Kelvin angle', () => {
  const { brightest } = atFroude(0.7);
  assert.ok(brightest > 16.5 && brightest < kelvinDeg, `brightest ray at ${brightest} degrees`);
});

test('fast boats leave narrower bright arms, and faster is narrower still', () => {
  const a = atFroude(1.5).brightest;
  const b = atFroude(2.5).brightest;
  assert.ok(a < 14, `at Froude 1.5 the arms are at ${a} degrees`);
  assert.ok(b < a, `${b} should be narrower than ${a}`);
});

test('the pattern depends only on the Froude number', () => {
  const small = ridgeProfile(0.9 * Math.sqrt(G * 2), 2);
  const large = ridgeProfile(0.9 * Math.sqrt(G * 50), 50);
  assert.equal(small.brightest, large.brightest);
  small.energy.forEach((e, i) => {
    const ratio = e / small.energy[0];
    const other = large.energy[i] / large.energy[0];
    assert.ok(Math.abs(ratio - other) < 1e-6 * Math.max(1, ratio));
  });
});

test('the profile covers the requested angles', () => {
  const p = ridgeProfile(5, 10, { from: 4, to: 6, step: 1, count: 201 });
  assert.deepEqual(p.angles, [4, 5, 6]);
  assert.equal(p.energy.length, 3);
});

test('fast boats are measured closer up, slow ones ten wavelengths out', () => {
  const slow = 0.7 * Math.sqrt(G * L);
  const fast = 3 * Math.sqrt(G * L);
  assert.equal(viewLength(slow, L, 480), 10 * transverseWavelength(slow));
  assert.equal(viewLength(fast, L, 480), 800);
  const p = atFroude(3);
  assert.equal(p.far, 800);
  assert.equal(p.near, 480);
});

test('the wave sum has enough points: four times as many change nothing that is shown', () => {
  for (const Fr of [0.7, 3]) {
    const U = Fr * Math.sqrt(G * L);
    const pixel = viewLength(U, L, 480) / 480;
    const a = ridgeProfile(U, L, { pixel });
    const b = ridgeProfile(U, L, { pixel, count: 4801 });
    assert.equal(a.brightest, b.brightest);
    const top = Math.max(...b.energy);
    a.energy.forEach((e, i) => assert.ok(Math.abs(e - b.energy[i]) < 1e-3 * top, `Froude ${Fr}, ${a.angles[i]} degrees`));
    assert.ok(a.energy.at(-1) < 1e-3 * top, 'the water at 30 degrees is nearly still');
  }
});

test('the marked arms are where the drawn, faded waves are brightest', () => {
  const U = 3 * Math.sqrt(G * L);
  const pixel = viewLength(U, L, 480) / 480;
  const drawn = ridgeProfile(U, L, { pixel });
  assert.ok(drawn.brightest < 7, `arms at ${drawn.brightest} degrees`);
});
