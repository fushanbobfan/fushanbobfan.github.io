import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HULLS, BEAM, DEPTH } from '../src/hulls.js';
import { area } from '../src/geometry.js';
import {
  makeSection, floatAt, gzAt, upright, gzCurve, curveFeatures, waterLevel, hullAt, sideSection, listAngle, gmFromList,
} from '../src/hydrostatics.js';

const DEG = Math.PI / 180;
const close = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
const box = (draft, kg) => makeSection(HULLS.barge.outline, draft, kg);

test('a box barge has the textbook upright figures', () => {
  const s = box(3, 3.5);
  close(s.displaced, 30);
  const u = upright(s);
  close(u.kb, 1.5);
  close(u.bm, BEAM ** 2 / (12 * 3));
  close(u.gm, 1.5 + 100 / 36 - 3.5);
});

test('a catamaran gets its BM from both hulls far apart', () => {
  const s = makeSection(HULLS.catamaran.outline, 2, 4);
  close(s.displaced, 10);
  const u = upright(s);
  assert.equal(u.waterline.length, 4);
  close(u.kb, 1);
  close(u.bm, (2 * (5 ** 3 - 2.5 ** 3)) / 3 / 10);
});

test('every hull displaces the same area at every heel', () => {
  for (const hull of Object.values(HULLS)) {
    const s = makeSection(hull.outline, hull.draft, hull.kg);
    for (const deg of [0, 7, 33, 61, 90, 125, 170, 180]) {
      const f = floatAt(s, deg * DEG);
      close(area(f.wet), s.displaced, 1e-6);
    }
  }
});

test('upright, B is straight below G at the height KB', () => {
  for (const hull of Object.values(HULLS)) {
    const s = makeSection(hull.outline, hull.draft, hull.kg);
    const f = floatAt(s, 0);
    close(f.b[0], 0, 1e-9);
    close(f.b[1] + hull.kg, upright(s).kb, 1e-6);
    close(f.level + hull.kg, hull.draft, 1e-6);
  }
});

test('GZ is odd in the heel and zero upside down', () => {
  for (const hull of Object.values(HULLS)) {
    const s = makeSection(hull.outline, hull.draft, hull.kg);
    for (const deg of [4, 25, 80, 140]) close(gzAt(s, -deg * DEG), -gzAt(s, deg * DEG), 1e-6);
    close(gzAt(s, 180 * DEG), 0, 1e-6);
  }
});

test('at small heels GZ = GM sin(phi) for every hull', () => {
  for (const hull of Object.values(HULLS)) {
    const s = makeSection(hull.outline, hull.draft, hull.kg);
    const { gm } = upright(s);
    const phi = 0.2 * DEG;
    close(gzAt(s, phi) / Math.sin(phi), gm, 2e-3);
  }
});

test('a wall-sided box follows GZ = sin(phi) (GM + BM tan^2(phi) / 2)', () => {
  const s = box(3, 3.5);
  const { gm, bm } = upright(s);
  // The deck edge goes under and the bilge comes out at atan(3/5) = 31 degrees.
  for (const deg of [5, 10, 20, 30]) {
    const phi = deg * DEG;
    close(gzAt(s, phi), Math.sin(phi) * (gm + (bm * Math.tan(phi) ** 2) / 2), 1e-6);
  }
  // Past it the formula overstates GZ.
  const phi = 45 * DEG;
  assert.ok(gzAt(s, phi) < Math.sin(phi) * (gm + (bm * Math.tan(phi) ** 2) / 2));
});

test('a box with negative GM lolls where the wall-sided formula says', () => {
  const s = box(3, 4.6);
  const { gm, bm } = upright(s);
  assert.ok(gm < 0);
  const expected = Math.atan(Math.sqrt((-2 * gm) / bm)) / DEG;
  const f = curveFeatures(s);
  close(f.loll, expected, 1e-4);
  assert.ok(f.vanishing > f.loll);
  assert.ok(gzAt(s, (f.vanishing - 1) * DEG) > 0);
  assert.ok(gzAt(s, (f.vanishing + 1) * DEG) < 0);
});

test('a stiff box has no loll, a peak and a vanishing angle', () => {
  const s = box(3, 3.5);
  const f = curveFeatures(s);
  assert.equal(f.loll, null);
  assert.ok(f.maxGz > 0 && f.maxAt > 20 && f.maxAt < 90);
  close(gzAt(s, f.vanishing * DEG), 0, 1e-6);
  assert.ok(gzAt(s, (f.vanishing + 2) * DEG) < 0);
});

test('a box loaded to the deck with G at the deck capsizes from any heel', () => {
  const s = box(3, DEPTH);
  const curve = gzCurve(s);
  assert.ok(curve.slice(1, -1).every(([, g]) => g < 0));
  const f = curveFeatures(s, curve);
  assert.deepEqual([f.maxGz, f.loll, f.vanishing], [null, null, null]);
});

test('the water level found leaves the displaced area below it', () => {
  const s = box(2, 3);
  const hull = hullAt(s.outline, s.kg, 0.4);
  const level = waterLevel(hull, s.displaced);
  assert.ok(level > -3 && level < 3);
  const f = floatAt(s, 0.4);
  close(f.level, level);
});

test('a vanishing angle within the last degree before upside down is found', () => {
  const s = makeSection(HULLS.vee.outline, 4.9, 1.95);
  const f = curveFeatures(s);
  assert.ok(f.vanishing > 179 && f.vanishing < 180, String(f.vanishing));
  assert.ok(gzAt(s, (f.vanishing - 0.1) * DEG) > 0);
  assert.ok(gzAt(s, (f.vanishing + 0.1) * DEG) < 0);
  // A hull whose GZ only returns to zero at 180 degrees has no vanishing angle there.
  assert.equal(curveFeatures(box(3, DEPTH)).vanishing, null);
});

test('G moved sideways by t adds t cos(heel) to the lever, exactly', () => {
  for (const hull of Object.values(HULLS)) {
    const centred = makeSection(hull.outline, hull.draft, hull.kg);
    const off = makeSection(hull.outline, hull.draft, hull.kg, 0.4);
    for (const deg of [-150, -40, -5, 0, 12, 70, 135]) {
      const phi = deg * DEG;
      close(gzAt(off, phi), gzAt(centred, phi) + 0.4 * Math.cos(phi), 1e-6);
    }
  }
});

test('the lever to the right with G at t is the lever to the left with G at -t', () => {
  const s = makeSection(HULLS.cargo.outline, 3, 3.5, 0.3);
  for (const deg of [3, 30, 100]) {
    close(gzAt(sideSection(s, -1), deg * DEG), -gzAt(s, -deg * DEG), 1e-6);
    close(gzAt(sideSection(s, 1), deg * DEG), gzAt(s, deg * DEG), 0);
  }
});

test('G moved right lists the ship to the right, where the lever balances', () => {
  const s = makeSection(HULLS.cargo.outline, 3, 3.5, 0.1);
  const list = listAngle(s);
  assert.ok(list < 0 && list > -10, String(list));
  close(gzAt(s, list * DEG), 0, 1e-9);
  assert.equal(listAngle(makeSection(HULLS.cargo.outline, 3, 3.5)), 0);
  const left = listAngle(makeSection(HULLS.cargo.outline, 3, 3.5, -0.1));
  close(left, -list, 1e-9);
  // Too far for a tender ship: it goes over and rests past lying on its side.
  assert.ok(listAngle(makeSection(HULLS.barge.outline, 3, 4.6, 1)) < -90);
});

test('the inclining experiment reads GM back from a small list', () => {
  const s = makeSection(HULLS.cargo.outline, 3, 3.5, 0.05);
  const { gm } = upright(s);
  const read = gmFromList(0.05, listAngle(s));
  close(read, gm, 0.01 * gm);
  // A wall-sided box lists exactly where tan(phi) (GM + BM tan^2(phi) / 2) = t.
  const box = makeSection(HULLS.barge.outline, 3, 3.5, 0.2);
  const u = upright(box);
  const t = Math.tan(Math.abs(listAngle(box)) * DEG);
  close(t * (u.gm + (u.bm * t * t) / 2), 0.2, 1e-7);
  assert.equal(gmFromList(0, 3), null);
});

test('the largest GZ is looked for only up to the vanishing angle', () => {
  // G 0.6 m to the right, leaning right: the lever upside down is 0.6 m, but
  // the largest within the righting range is near 45 degrees.
  const s = sideSection(makeSection(HULLS.cargo.outline, 3, 3.5, 0.6), -1);
  const f = curveFeatures(s);
  assert.ok(f.vanishing < 90);
  assert.ok(f.maxAt > f.loll && f.maxAt < f.vanishing, JSON.stringify(f));
  assert.ok(f.maxGz < 0.5);
});

test('a narrow righting stretch and a balance within the first degree are both found', () => {
  // The lever on the right rights this ship only from 22.56 to 22.63 degrees.
  const narrow = makeSection(HULLS.barge.outline, 1.7, 5.5, 0.22);
  const list = listAngle(narrow);
  assert.ok(Math.abs(list + 22.5646) < 0.01, String(list));
  // A 1 cm shift lists the cargo ship half a degree; the curve marks it.
  const small = makeSection(HULLS.cargo.outline, 3, 3.5, 0.01);
  const f = curveFeatures(sideSection(small, -1));
  assert.ok(Math.abs(f.loll + listAngle(small)) < 1e-6, JSON.stringify(f));
  // On the other side of a top-heavy ship, the lever G off centre lends it
  // vanishes within the first degree.
  const top = makeSection(HULLS.cargo.outline, 3, 5.5, 0.01);
  const v = curveFeatures(top).vanishing;
  assert.ok(v > 0 && v < 1, String(v));
});
