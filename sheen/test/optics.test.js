import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  refractedCos,
  fresnel,
  airy,
  interfaces,
  reflectance,
  peakReflectance,
  fringeWavelengths,
  SOAP_FILM,
} from '../src/optics.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('Fresnel at normal incidence gives (n1 - n2) / (n1 + n2) for both polarizations', () => {
  const { rs, rp } = fresnel(1, 1, 1.5, 1);
  close(rs, -0.2, 1e-15);
  close(rp, 0.2, 1e-15); // the p sign convention flips at normal incidence
});

test('Fresnel energy is conserved at an interface: R + T = 1 for s and p', () => {
  const n1 = 1;
  const n2 = 1.33;
  for (const theta of [0, 0.3, 0.7, 1.2]) {
    const c1 = Math.cos(theta);
    const c2 = refractedCos(n1, theta, n2);
    const { rs, rp } = fresnel(n1, c1, n2, c2);
    const ts = (2 * n1 * c1) / (n1 * c1 + n2 * c2);
    const tp = (2 * n1 * c1) / (n2 * c1 + n1 * c2);
    const factor = (n2 * c2) / (n1 * c1);
    close(rs * rs + factor * ts * ts, 1, 1e-12, `s at ${theta}`);
    close(rp * rp + factor * tp * tp, 1, 1e-12, `p at ${theta}`);
  }
});

test('p reflection vanishes at Brewster\'s angle', () => {
  const n = 1.33;
  const theta = Math.atan(n);
  const { rp } = fresnel(1, Math.cos(theta), n, refractedCos(1, theta, n));
  close(rp, 0, 1e-12);
});

test('refractedCos is NaN past the critical angle', () => {
  assert.ok(Number.isNaN(refractedCos(1.5, 1.2, 1)));
  close(refractedCos(1.5, 0, 1), 1, 0);
});

test('the Airy closed form equals the sum of every bounce inside the film', () => {
  const r01 = -0.14;
  const r12 = 0.14;
  const t01t10 = 1 - r01 * r01; // Stokes relations for a lossless interface
  for (const phi of [0, 0.4, 1.9, Math.PI, 5.1]) {
    let re = r01;
    let im = 0;
    let amp = t01t10 * r12;
    for (let k = 1; k < 60; k++) {
      re += amp * Math.cos(k * phi);
      im += amp * Math.sin(k * phi);
      amp *= -r01 * r12; // r10 = -r01
    }
    close(airy(r01, r12, phi), re * re + im * im, 1e-14, `phi ${phi}`);
  }
});

test('a soap film of zero thickness reflects nothing', () => {
  for (const theta of [0, 0.5, 1]) {
    close(reflectance(SOAP_FILM, theta, 0, 550), 0, 1e-15);
  }
});

test('a very thin soap film reflects as the square of its thickness', () => {
  const r1 = reflectance(SOAP_FILM, 0, 1, 550);
  const r2 = reflectance(SOAP_FILM, 0, 2, 550);
  close(r2 / r1, 4, 5e-3);
});

test('the soap film is black exactly where the round trip is a whole number of waves', () => {
  const d = 500;
  for (const theta of [0, 0.6]) {
    const { dark, bright, flipped } = fringeWavelengths(SOAP_FILM, theta, d);
    assert.ok(flipped);
    assert.ok(dark.length >= 1 && bright.length >= 1);
    for (const lambda of dark) close(reflectance(SOAP_FILM, theta, d, lambda), 0, 1e-15);
    const peak = peakReflectance(SOAP_FILM, theta);
    for (const lambda of bright) close(reflectance(SOAP_FILM, theta, d, lambda), peak, 1e-12);
  }
});

test('tilting the film moves its dark wavelengths by the cosine of the angle inside', () => {
  const d = 400;
  const theta = 0.8;
  const cos1 = interfaces(SOAP_FILM, theta).cos1;
  const normal = fringeWavelengths(SOAP_FILM, 0, d, 200, 2000).dark;
  assert.ok(normal.length >= 3);
  for (const lambda of normal) {
    close(reflectance(SOAP_FILM, theta, d, lambda * cos1), 0, 1e-15);
    assert.ok(reflectance(SOAP_FILM, theta, d, lambda) > 1e-3);
  }
});

test('the soap film peak reflectance at normal incidence is about 7.7%', () => {
  const r = (1 - 1.33) / (1 + 1.33);
  close(peakReflectance(SOAP_FILM, 0), Math.pow((2 * Math.abs(r)) / (1 + r * r), 2), 1e-15);
  close(peakReflectance(SOAP_FILM, 0), 0.0771, 1e-4);
});

test('reflectance stays between 0 and the peak over thickness and wavelength', () => {
  const peak = peakReflectance(SOAP_FILM, 0.4);
  for (let d = 0; d <= 2000; d += 37) {
    for (let lambda = 380; lambda <= 780; lambda += 13) {
      const r = reflectance(SOAP_FILM, 0.4, d, lambda);
      assert.ok(r >= 0 && r <= peak + 1e-15, `${d} ${lambda} ${r}`);
    }
  }
});

test('the peak of an unequal film is reached by some phase, and only the equal film cancels fully', async () => {
  const { cancelsCompletely, airy } = await import('../src/optics.js');
  const coating = { above: 1, film: 1.38, below: 1.52 };
  const theta = (65 * Math.PI) / 180;
  const iface = interfaces(coating, theta);
  const mean = (phi) => 0.5 * (airy(iface.s[0], iface.s[1], phi) + airy(iface.p[0], iface.p[1], phi));
  let best = 0;
  for (let i = 0; i <= 200000; i++) best = Math.max(best, mean((2 * Math.PI * i) / 200000));
  const peak = peakReflectance(coating, theta);
  close(peak, best, 1e-9);
  // Averaging the two polarizations' separate peaks would overstate it.
  const sep = ([a, b]) => ((Math.abs(a) + Math.abs(b)) / (1 + Math.abs(a * b))) ** 2;
  assert.ok(0.5 * (sep(iface.s) + sep(iface.p)) > peak + 1e-3);

  assert.equal(cancelsCompletely(SOAP_FILM, theta), true);
  assert.equal(cancelsCompletely(coating, 0), false);
  const f = fringeWavelengths(coating, 0, 100);
  assert.equal(f.complete, false);
  assert.ok(reflectance(coating, 0, 100, f.dark[0]) > 0.005);
});
