import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cmf,
  WAVELENGTHS,
  spectrumToXYZ,
  balancedRGB,
  intoGamut,
  luminance,
  encodeSRGB,
  filmColour,
  colourTable,
  lookUp,
} from '../src/colour.js';
import { SOAP_FILM } from '../src/optics.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('the colour matching fit peaks near 1 at 555 nm and has the CIE areas', () => {
  close(cmf(555)[1], 1, 0.01);
  // The tabulated CIE 1931 functions each sum to about 106.86 at 1 nm steps.
  for (let k = 0; k < 3; k++) {
    const sum = WAVELENGTHS.reduce((s, l) => s + cmf(l)[k], 0);
    close(sum, 106.86, 1.5, `channel ${k}`);
  }
});

test('equal-energy white is white on screen, and half of it a neutral grey', () => {
  const white = balancedRGB(spectrumToXYZ(WAVELENGTHS.map(() => 1)));
  white.forEach((c) => close(c, 1, 1e-12));
  const grey = balancedRGB(spectrumToXYZ(WAVELENGTHS.map(() => 0.5)));
  grey.forEach((c) => close(c, 0.5, 1e-12));
});

test('a narrow band at 610 nm is red and one at 460 nm is blue', () => {
  const band = (centre) => WAVELENGTHS.map((l) => (Math.abs(l - centre) < 10 ? 1 : 0));
  const red = balancedRGB(spectrumToXYZ(band(610)));
  const blue = balancedRGB(spectrumToXYZ(band(460)));
  assert.ok(red[0] > red[1] && red[0] > red[2]);
  assert.ok(blue[2] > blue[0] && blue[2] > blue[1]);
});

test('the gamut step keeps luminance and only moves out-of-range colours', () => {
  const inside = [0.2, 0.5, 0.7];
  assert.deepEqual(intoGamut(inside), inside);
  for (const c of [[1.4, 0.3, -0.2], [-0.3, 0.9, 1.6], [0.1, -0.05, 0.8]]) {
    const out = intoGamut(c);
    out.forEach((v) => assert.ok(v >= -1e-12 && v <= 1 + 1e-12, `${c} -> ${out}`));
    close(luminance(out), luminance(c), 1e-12);
  }
  assert.deepEqual(intoGamut([3, 2, 2]), [1, 1, 1]);
});

test('sRGB encoding hits the standard points', () => {
  assert.equal(encodeSRGB(0), 0);
  assert.equal(encodeSRGB(1), 255);
  close(encodeSRGB(0.21404), 127.5, 0.5); // half-way on screen is 21.4% of the light
});

test('a soap film runs through Newton\'s colours as it thickens', () => {
  const at = (d) => filmColour(SOAP_FILM, 0, d).linear;
  // Thinner than a tenth of a wave: black.
  assert.ok(luminance(at(10)) < 0.05);
  // First-order white near a quarter wave of green (103 nm).
  const white = at(100);
  assert.ok(Math.min(...white) > 0.85);
  // Yellow: blue gone first.
  const yellow = at(150);
  assert.ok(yellow[0] > 0.7 && yellow[1] > 0.4 && yellow[2] < 0.2);
  // Purple where green is cancelled (2 n d = 550 nm, d = 207 nm).
  const purple = at(207);
  assert.ok(purple[1] < 0.05 && purple[0] > 0.1 && purple[2] > 0.3);
  // Second-order blue, then green.
  const blue = at(250);
  assert.ok(blue[2] > blue[1] && blue[1] > blue[0]);
  const green = at(500);
  assert.ok(green[1] > 3 * green[0] && green[1] > 3 * green[2]);
});

test('a thick soap film washes out to a pale grey', () => {
  const grey = filmColour(SOAP_FILM, 0, 5000).linear;
  grey.forEach((c) => close(c, grey[0], 0.02));
  close(grey[0], 0.51, 0.03);
});

test('the colour table matches the colour worked out directly', () => {
  const t = colourTable(SOAP_FILM, 0.3, 1200, 2);
  assert.equal(t.table.length, 601 * 3);
  for (const d of [0, 2, 150, 640, 1200]) {
    assert.deepEqual(lookUp(t, d), filmColour(SOAP_FILM, 0.3, d).rgb);
  }
  assert.deepEqual(lookUp(t, -5), lookUp(t, 0));
  assert.deepEqual(lookUp(t, 9999), lookUp(t, 1200));
});
