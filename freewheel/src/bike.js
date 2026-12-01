// The linearised Whipple bicycle: lean angle phi and steer angle delta of a
// bike rolling at forward speed v, its rider rigid and hands-free,
//
//   M q'' + v C1 q' + (g K0 + v^2 K2) q = 0,   q = [phi, delta],
//
// with the benchmark matrices of Meijaard, Papadopoulos, Ruina and Schwab
// (Proc. R. Soc. A 463, 2007). Angles are in radians, speed in m/s.

export const G = 9.81;

export const BENCHMARK = {
  M: [
    [80.81722, 2.31941332208709],
    [2.31941332208709, 0.29784188199686],
  ],
  C1: [
    [0, 33.86641391492494],
    [-0.85035641456978, 1.6854039739756],
  ],
  K0: [
    [-80.95, -2.59951685249872],
    [-2.59951685249872, -0.80329488458618],
  ],
  K2: [
    [0, 76.59734589573222],
    [0, 2.65431523794604],
  ],
  // Geometry used to turn steering into a change of heading.
  wheelbase: 1.02,
  trail: 0.08,
  steerTilt: Math.PI / 10,
};

// Damping and stiffness at speed v: C = v C1, K = g K0 + v^2 K2.
export function matricesAt(bike, v) {
  const C = bike.C1.map((row) => row.map((x) => v * x));
  const K = bike.K0.map((row, i) => row.map((x, j) => G * x + v * v * bike.K2[i][j]));
  return { M: bike.M, C, K };
}

// Coefficients [a4, a3, a2, a1, a0] of det(M s^2 + C s + K).
export function characteristic(bike, v) {
  const { M, C, K } = matricesAt(bike, v);
  const p = (i, j) => [M[i][j], C[i][j], K[i][j]];
  return subtract(multiply(p(0, 0), p(1, 1)), multiply(p(0, 1), p(1, 0)));
}

function multiply(a, b) {
  const out = new Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => { out[i + j] += x * y; }));
  return out;
}

function subtract(a, b) {
  return a.map((x, i) => x - b[i]);
}

// All roots of a real polynomial by the Durand-Kerner iteration, as
// {re, im}, sorted by real part then imaginary part.
export function polyRoots(coeffs) {
  const n = coeffs.length - 1;
  const lead = coeffs[0];
  const c = coeffs.map((x) => x / lead);
  const scale = 1 + Math.max(...c.slice(1).map(Math.abs));
  let z = Array.from({ length: n }, (_, k) => {
    const a = (2 * Math.PI * k) / n + 0.4;
    return { re: scale * Math.cos(a), im: scale * Math.sin(a) };
  });
  for (let iter = 0; iter < 500; iter++) {
    let moved = 0;
    z = z.map((zi, i) => {
      // Horner evaluation of the monic polynomial at zi.
      const num = c.slice(1).reduce((acc, ck) => add(mul(acc, zi), { re: ck, im: 0 }), { re: 1, im: 0 });
      let den = { re: 1, im: 0 };
      z.forEach((zj, j) => { if (j !== i) den = mul(den, sub(zi, zj)); });
      const step = div(num, den);
      moved = Math.max(moved, Math.hypot(step.re, step.im));
      return sub(zi, step);
    });
    if (moved < 1e-13 * scale) break;
  }
  return z
    .map((r) => ({ re: r.re, im: Math.abs(r.im) < 1e-9 * scale ? 0 : r.im }))
    .sort((a, b) => a.re - b.re || a.im - b.im);
}

const add = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const sub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const mul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
function div(a, b) {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}

export function eigenvalues(bike, v) {
  return polyRoots(characteristic(bike, v));
}

// Steer per unit lean in the motion that grows or decays at the real rate s:
// the first row of (M s^2 + C s + K) q = 0 gives delta / phi.
export function steerPerLean(bike, v, s) {
  const { M, C, K } = matricesAt(bike, v);
  const a = (i, j) => M[i][j] * s * s + C[i][j] * s + K[i][j];
  return -a(0, 0) / a(0, 1);
}

export function growthRate(bike, v) {
  return Math.max(...eigenvalues(bike, v).map((e) => e.re));
}

// The speeds between which every motion dies away: the weave speed, where
// the wobbling motion stops growing, and the capsize speed, where the slow
// fall begins to grow again. Found by bisection on the largest real part.
// null if no speed up to vMax is stable; capsize is null if the band runs
// past vMax. Results are kept per bike, since the page asks often.
const ranges = new WeakMap();

export const SEARCH_TOP = 30;

export function stableRange(bike, vMax = SEARCH_TOP) {
  if (!ranges.has(bike)) ranges.set(bike, new Map());
  const cache = ranges.get(bike);
  if (!cache.has(vMax)) cache.set(vMax, findRange(bike, vMax));
  return cache.get(vMax);
}

function findRange(bike, vMax) {
  const steps = Math.round(40 * vMax);
  let lo = null;
  let hi = null;
  let prev = growthRate(bike, 0);
  for (let k = 1; k <= steps; k++) {
    const v = (vMax * k) / steps;
    const g = growthRate(bike, v);
    if (prev >= 0 && g < 0 && lo === null) lo = bisect(bike, v - vMax / steps, v);
    if (prev < 0 && g >= 0 && lo !== null) { hi = bisect(bike, v - vMax / steps, v); break; }
    prev = g;
  }
  return lo === null ? null : { weave: lo, capsize: hi };
}

function bisect(bike, a, b) {
  const sa = Math.sign(growthRate(bike, a));
  for (let i = 0; i < 80; i++) {
    const m = (a + b) / 2;
    if (Math.sign(growthRate(bike, m)) === sa) a = m;
    else b = m;
  }
  return (a + b) / 2;
}
