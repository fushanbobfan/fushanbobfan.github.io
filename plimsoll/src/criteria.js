// The general intact stability criteria of the 2008 Intact Stability Code,
// checked on a ship's GZ curve.
//
// GZ at heel phi for G at height KG is KN(phi) - KG sin(phi), where KN is the
// lever measured from the keel instead of from G (the "cross curves" of
// stability). KN depends on the hull and the draft only, so once it is worked
// out, the criteria can be checked for any height of G at no extra cost.

import { gzAt, upright, makeSection } from './hydrostatics.js';

const DEG = Math.PI / 180;
// KN is sampled every quarter degree from 0 to 180.
export const KN_STEP = 0.25;

export const RULES = [
  { id: 'area30', text: 'Area under GZ up to 30°', need: 0.055, unit: 'm·rad' },
  { id: 'area40', text: 'Area under GZ up to 40°', need: 0.09, unit: 'm·rad' },
  { id: 'area3040', text: 'Area under GZ from 30° to 40°', need: 0.03, unit: 'm·rad' },
  { id: 'gz30', text: 'Largest GZ at 30° or more', need: 0.2, unit: 'm' },
  { id: 'maxAt', text: 'Heel of the largest GZ', need: 25, unit: '°' },
  { id: 'gm', text: 'Initial GM', need: 0.15, unit: 'm' },
];

// KN at every sample: GZ of the same hull and draft with G at the keel.
export function knCurve(outline, draft) {
  const keel = makeSection(outline, draft, 0);
  const kn = [];
  for (let i = 0; i * KN_STEP <= 180 + 1e-9; i++) kn.push(gzAt(keel, i * KN_STEP * DEG));
  return { kn, km: upright(keel).km };
}

export function gzFromKn(kn, kg) {
  return kn.map((v, i) => v - kg * Math.sin(i * KN_STEP * DEG));
}

// Area under GZ between two heels in degrees on the sample grid, in metre
// radians, by the trapezium rule.
export function areaBetween(gz, from, to) {
  const a = Math.round(from / KN_STEP);
  const b = Math.round(to / KN_STEP);
  let s = 0;
  for (let i = a; i < b; i++) s += (gz[i] + gz[i + 1]) / 2;
  return s * KN_STEP * DEG;
}

// The heel of the largest GZ, refined by a parabola through the highest
// sample and its neighbours.
export function peak(gz) {
  let best = 0;
  for (let i = 1; i < gz.length; i++) if (gz[i] > gz[best]) best = i;
  let at = best * KN_STEP;
  let value = gz[best];
  if (best > 0 && best < gz.length - 1) {
    const [y0, y1, y2] = [gz[best - 1], gz[best], gz[best + 1]];
    const bend = y0 - 2 * y1 + y2;
    if (bend < 0) {
      const shift = (0.5 * (y0 - y2)) / bend;
      at += shift * KN_STEP;
      value = y1 - 0.25 * (y0 - y2) * shift;
    }
  }
  return { at, value };
}

// Each rule with what the ship has and whether it passes.
export function check(cross, kg) {
  const gz = gzFromKn(cross.kn, kg);
  const top = peak(gz);
  const from30 = gz.slice(Math.round(30 / KN_STEP));
  const have = {
    area30: areaBetween(gz, 0, 30),
    area40: areaBetween(gz, 0, 40),
    area3040: areaBetween(gz, 30, 40),
    gz30: Math.max(...from30),
    maxAt: top.at,
    gm: cross.km - kg,
  };
  return RULES.map((r) => ({ ...r, have: have[r.id], pass: have[r.id] >= r.need }));
}

export function passesAll(cross, kg) {
  return check(cross, kg).every((r) => r.pass);
}

// The highest G, to the nearest centimetre, at which the ship meets every
// rule, searching down from the deck; null if none does even with G at the
// keel. Every area and lever falls as G rises, but the heel of the largest GZ
// need not, so the search walks down rather than bisecting.
export function highestPassingKg(cross, top = 6) {
  for (let cm = Math.round(top * 100); cm >= 0; cm--) {
    if (passesAll(cross, cm / 100)) return cm / 100;
  }
  return null;
}
