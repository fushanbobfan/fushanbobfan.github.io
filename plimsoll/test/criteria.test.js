import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HULLS, DEPTH } from '../src/hulls.js';
import { makeSection, gzAt, upright, curveFeatures } from '../src/hydrostatics.js';
import {
  RULES, KN_STEP, knCurve, gzFromKn, areaBetween, peak, check, passesAll, highestPassingKg,
} from '../src/criteria.js';

const DEG = Math.PI / 180;
const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('GZ for any G is KN less KG sin(heel)', () => {
  for (const hull of Object.values(HULLS)) {
    const cross = knCurve(hull.outline, hull.draft);
    const s = makeSection(hull.outline, hull.draft, hull.kg);
    const gz = gzFromKn(cross.kn, hull.kg);
    for (const d of [10, 35.5, 90, 150]) close(gz[d / KN_STEP], gzAt(s, d * DEG), 1e-7);
    close(cross.km, upright(s).km, 1e-9);
  }
});

test('the area up to 30 degrees of a wall-sided box matches the integral of its formula', () => {
  const s = makeSection(HULLS.barge.outline, 3, 3.5);
  const { gm, bm } = upright(s);
  const cross = knCurve(HULLS.barge.outline, 3);
  const gz = gzFromKn(cross.kn, 3.5);
  const phi = 30 * DEG;
  const exact = gm * (1 - Math.cos(phi)) + 0.5 * bm * (1 / Math.cos(phi) + Math.cos(phi) - 2);
  close(areaBetween(gz, 0, 30), exact, 1e-5);
  // Areas add up.
  close(areaBetween(gz, 0, 40), areaBetween(gz, 0, 30) + areaBetween(gz, 30, 40), 1e-12);
});

test('the peak is found between samples', () => {
  const at = 37.1;
  const gz = Array.from({ length: 721 }, (_, i) => 1 - ((i * KN_STEP - at) / 20) ** 2);
  const p = peak(gz);
  close(p.at, at, 1e-9);
  close(p.value, 1, 1e-9);
  // It agrees with the 1 degree curve features to within a degree.
  const s = makeSection(HULLS.cargo.outline, 3, 3.5);
  const ours = peak(gzFromKn(knCurve(HULLS.cargo.outline, 3).kn, 3.5));
  assert.ok(Math.abs(ours.at - curveFeatures(s).maxAt) <= 1);
});

test('the rules are the six general criteria in order', () => {
  assert.deepEqual(RULES.map((r) => [r.id, r.need]), [
    ['area30', 0.055], ['area40', 0.09], ['area3040', 0.03], ['gz30', 0.2], ['maxAt', 25], ['gm', 0.15],
  ]);
});

test('a cargo ship loaded low passes every rule and one with deck cargo fails several', () => {
  const cross = knCurve(HULLS.cargo.outline, 3);
  assert.ok(passesAll(cross, 3));
  const tender = check(cross, 4.6);
  const failed = tender.filter((r) => !r.pass).map((r) => r.id);
  assert.ok(failed.includes('gz30') && failed.includes('gm'), failed.join());
});

test('the highest passing G passes and a centimetre higher fails', () => {
  for (const hull of Object.values(HULLS)) {
    const cross = knCurve(hull.outline, hull.draft);
    const kg = highestPassingKg(cross, DEPTH);
    assert.ok(kg !== null && kg > 0, hull.label);
    assert.ok(passesAll(cross, kg), `${hull.label} ${kg}`);
    if (kg < DEPTH) assert.ok(!passesAll(cross, kg + 0.01), `${hull.label} ${kg + 0.01}`);
  }
});

test('the catamaran meets every rule even with G at its deck, its largest GZ near 30 degrees', () => {
  // Its windward hull lifts out of the water near 30 degrees, so the peak sits close to it.
  const cross = knCurve(HULLS.catamaran.outline, 2);
  assert.ok(passesAll(cross, DEPTH));
  assert.equal(highestPassingKg(cross, DEPTH), DEPTH);
  const r = Object.fromEntries(check(cross, 5).map((x) => [x.id, x]));
  assert.ok(r.maxAt.have > 25 && r.maxAt.have < 32);
});
