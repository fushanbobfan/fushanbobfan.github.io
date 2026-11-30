// From a reflectance spectrum to a colour on screen: CIE 1931 colour matching,
// white light of equal energy at every wavelength, and the sRGB display.

import { interfaces, reflectance, peakReflectance } from './optics.js';

// Analytic fit to the CIE 1931 2-degree colour matching functions by Wyman,
// Sloan and Shirley (JCGT 2013), a sum of Gaussians with different widths on
// either side of each peak.
function lobe(x, mu, s1, s2) {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
}

export function cmf(lambda) {
  return [
    1.056 * lobe(lambda, 599.8, 37.9, 31.0) +
      0.362 * lobe(lambda, 442.0, 16.0, 26.7) -
      0.065 * lobe(lambda, 501.1, 20.4, 26.2),
    0.821 * lobe(lambda, 568.8, 46.9, 40.5) + 0.286 * lobe(lambda, 530.9, 16.3, 31.1),
    1.217 * lobe(lambda, 437.0, 11.8, 36.0) + 0.681 * lobe(lambda, 459.0, 26.0, 13.8),
  ];
}

// 1 nm steps across the visible range: fine enough to follow the fringes of
// a film several micrometres thick.
export const LAMBDA_MIN = 380;
export const LAMBDA_MAX = 780;
export const WAVELENGTHS = Array.from({ length: LAMBDA_MAX - LAMBDA_MIN + 1 }, (_, i) => LAMBDA_MIN + i);
const CMF = WAVELENGTHS.map(cmf);
const Y_SUM = CMF.reduce((s, c) => s + c[1], 0);

// XYZ of light with spectrum R under equal-energy white, scaled so that a
// perfect white reflector has Y = 1.
export function spectrumToXYZ(spectrum) {
  let x = 0;
  let y = 0;
  let z = 0;
  for (let i = 0; i < spectrum.length; i++) {
    const r = spectrum[i];
    x += r * CMF[i][0];
    y += r * CMF[i][1];
    z += r * CMF[i][2];
  }
  return [x / Y_SUM, y / Y_SUM, z / Y_SUM];
}

const XYZ_TO_RGB = [
  [3.2406, -1.5372, -0.4986],
  [-0.9689, 1.8758, 0.0415],
  [0.0557, -0.204, 1.057],
];

export function xyzToLinearRGB([x, y, z]) {
  return XYZ_TO_RGB.map((row) => row[0] * x + row[1] * y + row[2] * z);
}

// The display's white stands for the equal-energy white light: each channel
// is divided by what a perfect white reflector gives, so white paper shows
// as white.
const WHITE_RGB = xyzToLinearRGB(spectrumToXYZ(WAVELENGTHS.map(() => 1)));

export function balancedRGB(xyz) {
  const rgb = xyzToLinearRGB(xyz);
  return rgb.map((c, i) => c / WHITE_RGB[i]);
}

export function luminance([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Bring a colour inside the display's range by moving it towards the grey of
// the same luminance only as far as needed. Luminance above 1 becomes white.
export function intoGamut(rgb) {
  const y = luminance(rgb);
  if (y >= 1) return [1, 1, 1];
  if (y <= 0) return [0, 0, 0];
  let t = 1;
  for (const c of rgb) {
    if (c > 1) t = Math.min(t, (1 - y) / (c - y));
    if (c < 0) t = Math.min(t, y / (y - c));
  }
  return rgb.map((c) => y + t * (c - y));
}

export function encodeSRGB(c) {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
}

// Reflectance spectrum of the film at one thickness, on WAVELENGTHS.
export function filmSpectrum(film, theta, d, iface = interfaces(film, theta)) {
  return WAVELENGTHS.map((lambda) => reflectance(film, theta, d, lambda, iface));
}

// A film reflects a few percent of the light at most, so the colour is
// shown with the exposure raised until the film's brightest possible
// reflection would be the display's white. A thick film, which reflects
// about half its peak on average, then shows as a pale grey.
export function exposure(film, theta) {
  return 1 / peakReflectance(film, theta);
}

// Display colour of the film at one thickness, as 0-255 sRGB, with the
// spectrum and the linear colour before the gamut step.
export function filmColour(film, theta, d, gain = exposure(film, theta), iface = interfaces(film, theta)) {
  const spectrum = filmSpectrum(film, theta, d, iface);
  const xyz = spectrumToXYZ(spectrum);
  const linear = balancedRGB(xyz).map((c) => c * gain);
  const rgb = intoGamut(linear).map(encodeSRGB);
  return { spectrum, xyz, linear, rgb };
}

// Colours for thicknesses 0, step, 2 step, ... up to maxThickness, packed as
// RGB bytes, so a drawing can look a thickness up instead of redoing the
// spectrum for every pixel.
export function colourTable(film, theta, maxThickness, step = 1) {
  const n = Math.floor(maxThickness / step) + 1;
  const table = new Uint8ClampedArray(n * 3);
  const iface = interfaces(film, theta);
  const gain = exposure(film, theta);
  for (let i = 0; i < n; i++) {
    const { rgb } = filmColour(film, theta, i * step, gain, iface);
    table[3 * i] = rgb[0];
    table[3 * i + 1] = rgb[1];
    table[3 * i + 2] = rgb[2];
  }
  return { table, step, maxThickness: (n - 1) * step };
}

// Look a thickness up in a colour table, clamping to its range.
export function lookUp({ table, step }, d) {
  const n = table.length / 3;
  const i = Math.min(n - 1, Math.max(0, Math.round(d / step)));
  return [table[3 * i], table[3 * i + 1], table[3 * i + 2]];
}
