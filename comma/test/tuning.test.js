import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TUNINGS, COMMA, SYNTONIC, PURE, NAMES, MIDDLE_C, chordErrors, pitch, stacked, chord, pureChord, frequency,
} from '../src/tuning.js';

const near = (a, b, tol = 0.001, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not ${b}`);
const scale = (narrow) => NAMES.map((_, k) => pitch(narrow, k)).sort((a, b) => a - b);

test('the two commas have their usual sizes', () => {
  near(COMMA, 1200 * Math.log2(531441 / 524288), 1e-9);
  near(COMMA, 23.46);
  near(SYNTONIC, 1200 * Math.log2(81 / 80), 1e-9);
});

test('twelve pure fifths overshoot by the comma, and no smaller stack comes as close', () => {
  assert.equal(stacked(0), 0);
  near(stacked(12), COMMA, 1e-9);
  for (let n = 1; n < 12; n++) assert.ok(Math.min(stacked(n), 1200 - stacked(n)) > 90, String(n));
});

test('every tuning gives up exactly one comma round the circle', () => {
  for (const [key, { narrow }] of Object.entries(TUNINGS)) {
    assert.equal(narrow.length, 12);
    near(narrow.reduce((a, b) => a + b), COMMA, 1e-9, key);
  }
});

// Published tables, C to B in cents.
test('the historical tunings match their published tables', () => {
  const tables = {
    werckmeister: [0, 90.225, 192.18, 294.135, 390.225, 498.045, 588.27, 696.09, 792.18, 888.27, 996.09, 1092.18],
    kirnberger: [0, 90.225, 193.157, 294.135, 386.314, 498.045, 590.224, 696.578, 792.18, 889.735, 996.09, 1088.269],
  };
  for (const [key, table] of Object.entries(tables)) {
    scale(TUNINGS[key].narrow).forEach((c, i) => near(c, table[i], 0.0011, `${key} ${i}`));
  }
  scale(TUNINGS.equal.narrow).forEach((c, i) => near(c, 100 * i, 1e-6));
  // Vallotti as differences from equal temperament with A at 0, in order of fifths from C.
  const v = TUNINGS.vallotti.narrow;
  const fromEqual = [5.9, 3.9, 2, 0, -2, -3.9, -2, 0, 2, 3.9, 5.9, 7.8];
  fromEqual.forEach((d, k) => near(pitch(v, k) - ((700 * k) % 1200) - (pitch(v, 3) - 900), d, 0.06, NAMES[k]));
});

test('the wolves are the right size and in the right place', () => {
  near(PURE.fifth + chordErrors(TUNINGS.pythagorean.narrow, 8).fifth, 678.495);
  near(PURE.fifth + chordErrors(TUNINGS.meantone.narrow, 8).fifth, 737.637);
});

test('meantone has eight pure major thirds and four that are 41 cents wide', () => {
  const thirds = NAMES.map((_, k) => chordErrors(TUNINGS.meantone.narrow, k).major);
  thirds.forEach((e, k) => near(e, k >= 5 && k <= 8 ? 41.059 : 0, 0.001, NAMES[k]));
});

test('the errors of a chord agree with the pitches of its notes', () => {
  const up = (narrow, from, to) => (pitch(narrow, to) - pitch(narrow, from) + 2400) % 1200;
  for (const { narrow } of Object.values(TUNINGS)) {
    for (let k = 0; k < 12; k++) {
      const e = chordErrors(narrow, k);
      near(up(narrow, k, k + 1) - PURE.fifth, e.fifth, 1e-6);
      near(up(narrow, k, k + 4) - PURE.major, e.major, 1e-6);
      near(up(narrow, k + 4, k + 1) - PURE.minor, e.minor, 1e-6);
      const [root, third, fifth] = chord(narrow, k);
      const pure = pureChord(narrow, k);
      assert.equal(root, pure[0]);
      near(third - pure[1], e.major, 1e-9);
      near(fifth - pure[2], e.fifth, 1e-9);
    }
  }
});

test('frequencies count from middle C, with A at 440 in equal temperament', () => {
  near(MIDDLE_C, 261.6256, 0.0001);
  near(frequency(pitch(TUNINGS.equal.narrow, 3)), 440, 1e-6);
  near(frequency(1200), 2 * MIDDLE_C, 1e-9);
});
