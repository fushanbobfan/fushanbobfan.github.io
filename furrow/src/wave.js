// Waves on deep water and the wake of a boat moving at a steady speed.
//
// Distances are in metres and times in seconds. The boat sails in a straight
// line; `s` is distance behind it along its track and `y` distance to one side.

export const G = 9.81;

// The half-angle of the Kelvin wedge: asin(1/3), about 19.47 degrees.
export const KELVIN = Math.asin(1 / 3);

// Deep-water waves: a wave of wavenumber k runs at the phase speed sqrt(g/k),
// and its energy travels at the group speed, half of that.
export const phaseSpeed = (k) => Math.sqrt(G / k);
export const groupSpeed = (k) => phaseSpeed(k) / 2;

// The wave that keeps pace with a boat at speed U, running straight behind it:
// the transverse wave, of wavelength 2 pi U^2 / g.
export const transverseWavelength = (U) => (2 * Math.PI * U * U) / G;

// A wave whose crests are turned by theta from square across the track keeps its
// pattern still under the boat only if its phase speed is U cos(theta), which
// fixes its wavenumber.
export const steadyWavenumber = (U, theta) => G / (U * U * Math.cos(theta) ** 2);

// Where that wave shows up: its energy, travelling at half the phase speed,
// lies along a ray at angle phi from the track with tan(phi) = tan(theta) / (1 + 2 tan^2(theta)).
export function rayAngle(theta) {
  const t = Math.tan(theta);
  return Math.atan(t / (1 + 2 * t * t));
}

// How far behind the boat a picture `cols` cells wide reaches: ten transverse
// wavelengths, unless that would make waves as long as the hull, which are the
// ones it makes most strongly, shorter than six cells. Fast boats are shown
// closer up so their bright arms are not blurred away.
export const viewLength = (U, L, cols) => Math.min(10 * transverseWavelength(U), (cols * L) / 6);

// The hull length Froude number U / sqrt(g L).
export const froude = (U, L) => U / Math.sqrt(G * L);

// How strongly a smooth bump of pressure about a hull length long, exp(-(2r/L)^2),
// makes waves of wavenumber k: its Fourier transform, exp(-(kL/4)^2).
export const hullFilter = (k, L) => Math.exp(-(((k * L) / 4) ** 2));

// The sample points in t = tan(theta) for the wave sum. The weight of a wave
// falls off as exp(-(k L / 4)^2) with k = k0 (1 + t^2); the sum stops where it is
// below 1e-4 of the transverse wave, but always reaches t = 2.5 so the Kelvin ray
// (t = 1/sqrt 2) and the waves beyond it are in even for slow boats.
//
// Given `pixel`, the size of one cell of a picture in metres, waves too short
// for the picture to show are faded out, so they blur to still water instead of
// drawing false patterns; a wave four cells long keeps 1/e of its weight.
export function waveSamples(U, L, count = 1200, { pixel = 0 } = {}) {
  const k0 = G / (U * U);
  const cut = (4 * Math.sqrt(Math.log(1e4))) / (k0 * L); // 1 + t^2 at the cut-off
  const tMax = Math.max(2.5, Math.sqrt(Math.max(cut - 1, 0)));
  const n = count | 1; // odd, so the samples are symmetric about t = 0
  const dt = (2 * tMax) / (n - 1);
  const t = new Float64Array(n);
  const k = new Float64Array(n);
  const w = new Float64Array(n);
  const base = hullFilter(k0, L);
  const shortest = pixel > 0 ? Math.PI / (2 * pixel) : Infinity; // half the picture's Nyquist wavenumber
  for (let i = 0; i < n; i += 1) {
    const ti = -tMax + i * dt;
    const q = 1 + ti * ti;
    t[i] = ti;
    k[i] = k0 * Math.sqrt(q); // wavenumber times cos(theta), for the phase
    // A(theta) d(theta) with A = sec^4(theta) * filter, written in t: (1 + t^2) dt.
    const end = i === 0 || i === n - 1 ? 0.5 : 1;
    const blur = Math.exp(-(((k0 * q) / shortest) ** 2));
    w[i] = (end * dt * q * hullFilter(k0 * q, L) * blur) / base;
  }
  return { t, k, w, tMax, k0 };
}

// Height of the water at (s, y), in arbitrary units, from the linear theory of
// a pressure bump moving over deep water: the sum over directions theta of
// A(theta) sin(k (s cos(theta) + y sin(theta))). Only the waves left behind are
// counted, so the field is zero ahead of the boat (s < 0); the local hump right
// under the hull is left out.
export function heightAt(samples, s, y) {
  if (s < 0) return 0;
  const { t, k, w } = samples;
  let sum = 0;
  for (let i = 0; i < t.length; i += 1) {
    sum += w[i] * Math.sin(k[i] * (s + y * t[i]));
  }
  return sum;
}

// Fill rows [row0, row1) of a grid of heights. The grid covers s from 0 to
// `length` behind the boat (columns) and y from -width/2 to width/2 (rows).
// The field is symmetric in y, so each row is computed once and mirrored.
// Along a row each wave's phase grows by the same step from one cell to the
// next, so the sines are carried along by rotating a unit vector rather than
// calling Math.sin for every cell.
export function fillRows(grid, samples, view, row0, row1) {
  const { cols, rows, length, width } = view;
  const { t, k, w } = samples;
  const ds = length / cols;
  const line = new Float64Array(cols);
  for (let r = row0; r < row1; r += 1) {
    const mirror = rows - 1 - r;
    if (mirror < r) continue; // already filled from its mirror
    const y = width * ((r + 0.5) / rows - 0.5);
    line.fill(0);
    for (let i = 0; i < t.length; i += 1) {
      const wi = w[i];
      if (wi === 0) continue;
      const phase = k[i] * (0.5 * ds + y * t[i]);
      let re = Math.cos(phase);
      let im = Math.sin(phase);
      const cr = Math.cos(k[i] * ds);
      const ci = Math.sin(k[i] * ds);
      for (let c = 0; c < cols; c += 1) {
        line[c] += wi * im;
        const nr = re * cr - im * ci;
        im = re * ci + im * cr;
        re = nr;
      }
    }
    for (let c = 0; c < cols; c += 1) {
      grid[r * cols + c] = line[c];
      grid[mirror * cols + c] = line[c];
    }
  }
}
