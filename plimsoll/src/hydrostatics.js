// A floating cross-section: where it floats at any angle of heel, where the
// centre of buoyancy is, and the righting lever GZ.
//
// The ship's own frame has the keel K at the origin, y up along the
// centreline. G, the centre of gravity, sits on the centreline at height kg.
// Heel turns the hull anticlockwise by phi about G, so a positive heel puts
// the left side (x < 0) down. In the earth frame G is the origin and the
// water surface is the horizontal line y = level.

import { area, centroid, clipBelow, crossings, rotate, bounds } from './geometry.js';

const DEG = Math.PI / 180;

export function hullAt(outline, kg, phi) {
  return rotate(outline.map(([x, y]) => [x, y - kg]), phi);
}

// Width of the waterline: the total length of the line y = level inside the
// hull, which is how fast the displaced area grows as the water rises.
function waterlineWidth(hull, level) {
  const xs = crossings(hull, level);
  let w = 0;
  for (let i = 0; i + 1 < xs.length; i += 2) w += xs[i + 1] - xs[i];
  return w;
}

// The water level at which the turned hull displaces `displaced` square
// metres. The area below a line only grows as the line rises, so the level
// is kept inside a shrinking bracket; Newton steps use the waterline width as
// the slope, and a step that would leave the bracket bisects instead.
export function waterLevel(hull, displaced) {
  const { minY, maxY } = bounds(hull);
  let lo = minY;
  let hi = maxY;
  let level = (lo + hi) / 2;
  for (let i = 0; i < 100; i++) {
    const miss = area(clipBelow(hull, level)) - displaced;
    if (Math.abs(miss) < 1e-11 * displaced) break;
    if (miss < 0) lo = level;
    else hi = level;
    if (hi - lo < 1e-12) break;
    const width = waterlineWidth(hull, level);
    const next = width > 0 ? level - miss / width : NaN;
    level = next > lo && next < hi ? next : (lo + hi) / 2;
  }
  return level;
}

// Everything about the section floating at heel phi: the hull and water level
// in the earth frame, the centre of buoyancy B there, and GZ. GZ is minus B's
// sideways offset from G, so it is positive when buoyancy and weight together
// turn the ship back towards upright, and it changes sign with phi.
export function floatAt(section, phi) {
  const { outline, kg, displaced } = section;
  const hull = hullAt(outline, kg, phi);
  const level = waterLevel(hull, displaced);
  const wet = clipBelow(hull, level);
  const b = centroid(wet);
  return { phi, kg, hull, level, wet, b, gz: -b[0] };
}

export function gzAt(section, phi) {
  return floatAt(section, phi).gz;
}

// A hull with a given upright draft and height of G. Its displacement, the
// area below the upright waterline, stays the same at every heel.
export function makeSection(outline, draft, kg) {
  const displaced = area(clipBelow(outline, draft));
  return { outline, draft, kg, displaced };
}

// The upright figures of the section, from its waterline rather than from GZ:
// KB, the height of B; BM = I / A, where I is the second moment of the
// waterline about the centreline (per metre of length, the integral of x^2
// over the stretches of the waterline inside the hull) and A the displaced
// area; KM = KB + BM; and GM = KM - KG, the metacentric height.
export function upright(section) {
  const { outline, draft, kg, displaced } = section;
  const kb = centroid(clipBelow(outline, draft))[1];
  const xs = crossings(outline, draft);
  let inertia = 0;
  for (let i = 0; i + 1 < xs.length; i += 2) inertia += (xs[i + 1] ** 3 - xs[i] ** 3) / 3;
  const bm = inertia / displaced;
  return { kb, bm, km: kb + bm, gm: kb + bm - kg, waterline: xs };
}

// GZ every `step` degrees from 0 to 180.
export function gzCurve(section, step = 1) {
  const pts = [];
  for (let d = 0; d <= 180 + 1e-9; d += step) pts.push([d, gzAt(section, d * DEG)]);
  return pts;
}

// Refine a sign change of GZ between two heels (radians) by bisection.
function rootBetween(section, a, b) {
  let ga = gzAt(section, a);
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    const gm = gzAt(section, m);
    if (Math.sign(gm) === Math.sign(ga)) {
      a = m;
      ga = gm;
    } else {
      b = m;
    }
  }
  return (a + b) / 2;
}

// The features of a GZ curve read off a 1 degree sampling and refined:
// the largest GZ and its heel; the angle of loll, where a ship with negative
// GM comes to rest; and the angle of vanishing stability, beyond which GZ
// turns negative and the ship goes on over. Angles are in degrees; null
// where the curve has no such point.
export function curveFeatures(section, curve = gzCurve(section)) {
  let max = curve[0];
  for (const p of curve) if (p[1] > max[1]) max = p;
  // Start past the first degree: right at upright GZ is zero either way.
  let loll = null;
  let vanishing = null;
  const startsNegative = curve[1][1] < 0;
  for (let i = 1; i + 1 < curve.length; i++) {
    const [d0, g0] = curve[i];
    let [d1, g1] = curve[i + 1];
    // Upside down GZ is zero whatever the hull does just before, so the last
    // step is judged by GZ a hair short of 180 degrees.
    if (d1 >= 180) {
      d1 = 180 - 1e-3;
      g1 = gzAt(section, d1 * DEG);
    }
    if (g0 < 0 && g1 > 0 && startsNegative && loll === null && vanishing === null) {
      loll = rootBetween(section, d0 * DEG, d1 * DEG) / DEG;
    } else if (g0 > 0 && g1 < 0 && vanishing === null) {
      vanishing = rootBetween(section, d0 * DEG, d1 * DEG) / DEG;
    }
  }
  return {
    maxGz: max[1] > 1e-6 ? max[1] : null,
    maxAt: max[1] > 1e-6 ? max[0] : null,
    loll,
    vanishing,
  };
}
