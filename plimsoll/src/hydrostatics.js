// A floating cross-section: where it floats at any angle of heel, where the
// centre of buoyancy is, and the righting lever GZ.
//
// The ship's own frame has the keel K at the origin, y up along the
// centreline. G, the centre of gravity, sits at height kg, on the centreline
// unless cargo has moved it `tcg` metres to the right (x > 0). Heel turns the hull anticlockwise by phi about G, so a positive heel puts
// the left side (x < 0) down. In the earth frame G is the origin and the
// water surface is the horizontal line y = level.

import { area, centroid, clipBelow, crossings, rotate, bounds } from './geometry.js';

const DEG = Math.PI / 180;

export function hullAt(outline, kg, phi, tcg = 0) {
  return rotate(outline.map(([x, y]) => [x - tcg, y - kg]), phi);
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
  const { outline, kg, displaced, tcg = 0 } = section;
  const hull = hullAt(outline, kg, phi, tcg);
  const level = waterLevel(hull, displaced);
  const wet = clipBelow(hull, level);
  const b = centroid(wet);
  return { phi, kg, tcg, hull, level, wet, b, gz: -b[0] };
}

export function gzAt(section, phi) {
  return floatAt(section, phi).gz;
}

// A hull with a given upright draft and position of G. Its displacement, the
// area below the upright waterline, stays the same at every heel.
export function makeSection(outline, draft, kg, tcg = 0) {
  const displaced = area(clipBelow(outline, draft));
  return { outline, draft, kg, tcg, displaced };
}

// The lever the ship has on the side it leans to: for a heel of d degrees to
// the left (side 1) or right (side -1), positive when it turns the ship back
// upright. With G on the centreline it is the same on both sides; G moved to
// one side lengthens it on the other side and shortens it on its own. For a
// hull that is the same both sides, the lean to the right with G at tcg is
// the lean to the left with G at -tcg.
export function sideSection(section, side) {
  return side < 0 ? { ...section, tcg: -(section.tcg || 0) } : section;
}

// Where a ship with G off the centreline comes to rest: the first heel, on
// the side G has moved to, at which the lever there turns from heeling it
// over to righting it. In degrees, negative for a list to the right; past 90
// degrees when the ship goes over and rests on its side or further; null if
// it never balances short of upside down; 0 with G on the centreline.
export function listAngle(section) {
  const tcg = section.tcg || 0;
  if (tcg === 0) return 0;
  const side = tcg > 0 ? -1 : 1;
  const s = sideSection(section, side);
  // A twentieth of a degree: a stretch where the lever rights the ship can be
  // only a fraction of a degree wide before it turns against it again.
  const step = 0.05;
  let prev = gzAt(s, 0);
  for (let i = 1; i * step <= 180 + 1e-9; i++) {
    const d = i * step;
    const g = gzAt(s, d * DEG);
    if (prev < 0 && g >= 0) {
      let a = (d - step) * DEG;
      let b = d * DEG;
      for (let i = 0; i < 50; i++) {
        const m = (a + b) / 2;
        if (gzAt(s, m) < 0) a = m;
        else b = m;
      }
      return (side * (a + b)) / 2 / DEG;
    }
    prev = g;
  }
  return null;
}

// The inclining experiment: a ship's GM read from the list a known sideways
// shift of G gives, GM = shift / tan(list), as used to find a new ship's
// height of G.
export function gmFromList(tcg, listDeg) {
  if (!tcg || !listDeg) return null;
  return Math.abs(tcg) / Math.tan(Math.abs(listDeg) * DEG);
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
  // With G on the centreline GZ is zero upright, so the search starts past
  // the first degree; with G off it, the curve starts off zero and a balance
  // can lie within that first degree.
  let loll = null;
  let vanishing = null;
  const first = Math.abs(curve[0][1]) > 1e-9 ? 0 : 1;
  const startsNegative = curve[first][1] < 0;
  for (let i = first; i + 1 < curve.length; i++) {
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
  // The largest GZ is looked for within the range where the ship rights
  // itself, up to the vanishing angle: past it, G off the centreline can
  // leave a lever upside down that no one would count.
  let max = curve[0];
  for (const p of curve) {
    if (vanishing !== null && p[0] > vanishing) break;
    if (p[1] > max[1]) max = p;
  }
  return {
    maxGz: max[1] > 1e-6 ? max[1] : null,
    maxAt: max[1] > 1e-6 ? max[0] : null,
    loll,
    vanishing,
  };
}
