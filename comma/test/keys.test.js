import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CADENCE, ORDER, LAST, cadence, harshness, placed, withFifth } from '../src/keys.js';
import { toHash, fromHash } from '../src/link.js';
import { TUNINGS, COMMA, NAMES, chordErrors, frequency } from '../src/tuning.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);
const sum = (list) => list.reduce((a, b) => a + b);

test('in equal temperament a cadence is its semitones, moved to the key', () => {
  for (let k = 0; k < 12; k++) {
    const chords = cadence(TUNINGS.equal.narrow, k);
    const keynote = chords[0][1];
    assert.ok(keynote > -560 && keynote < 660, NAMES[k]);
    chords.forEach((chord, i) => chord.forEach((c, j) => near(c, keynote + 100 * CADENCE[i][j])));
  }
});

test('every chord of the cadence is a major chord of the tuning', () => {
  const major = (cents) => cents.map((c) => ((c % 1200) + 1200) % 1200);
  for (const { narrow } of Object.values(TUNINGS)) {
    for (let k = 0; k < 12; k++) {
      cadence(narrow, k).forEach((chord, i) => {
        const degree = [0, -1, 1, 0][i];
        const [bass, ...upper] = major(chord);
        const { major: third, fifth } = chordErrors(narrow, k + degree);
        const above = upper.map((c) => ((c - bass + 1200.0001) % 1200)).sort((a, b) => a - b);
        near(above[0], 0.0001, 1e-6);
        near(above[1], 386.3137 + third, 0.001);
        near(above[2], 701.955 + fifth, 0.001);
      });
    }
  }
});

test('no voice of a cadence strays from its place on the keyboard', () => {
  for (const { narrow } of Object.values(TUNINGS)) {
    for (let k = 0; k < 12; k++) {
      cadence(narrow, k).forEach((chord, i) => chord.forEach((c, j) => {
        const evenly = cadence(TUNINGS.equal.narrow, k)[i][j];
        assert.ok(Math.abs(c - evenly) < 45, `${NAMES[k]} ${i} ${j}: ${c} beside ${evenly}`);
      }));
    }
  }
});

test('meantone is sweet in C and harsh in F sharp, and equal temperament the same everywhere', () => {
  near(harshness(TUNINGS.meantone.narrow, 0), 0);
  near(harshness(TUNINGS.meantone.narrow, 6), 41.059, 0.001);
  for (let k = 0; k < 12; k++) near(harshness(TUNINGS.equal.narrow, k), 13.686, 0.001);
  assert.deepEqual([...ORDER].sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i));
  assert.equal(NAMES[ORDER[4]], 'C');
});

test('whatever the tuning, the twelve major thirds average the same', () => {
  const average = (narrow) => sum(NAMES.map((_, k) => chordErrors(narrow, k).major)) / 12;
  for (const { narrow } of Object.values(TUNINGS)) near(average(narrow), 13.686, 0.001);
  let own = TUNINGS.equal.narrow;
  for (let k = 0; k < 12; k++) own = withFifth(own, k, (k * 7) % 5);
  near(average(own), 13.686, 0.001);
});

test('setting one fifth moves only that one and the last', () => {
  const before = TUNINGS.werckmeister.narrow;
  const after = withFifth(before, 3, 2.5);
  near(sum(after), COMMA);
  after.forEach((n, k) => near(n, k === 3 ? 2.5 : k === LAST ? before[LAST] - 2.5 : before[k]));
  assert.deepEqual(withFifth(before, LAST, 5), before);
  assert.notEqual(after, before);
});

test('the note a third up is the tuning\'s own, not a pure one', () => {
  near(frequency(placed(TUNINGS.equal.narrow, 0, 9)), 440);
  near(placed(TUNINGS.meantone.narrow, 0, 4), 386.3137, 0.001);
});

test('tunings survive a trip through the address', () => {
  for (const [key, { narrow }] of Object.entries(TUNINGS)) assert.deepEqual(fromHash(toHash(key, narrow)), { key, narrow });
  const own = withFifth(TUNINGS.equal.narrow, 0, -3.5);
  const back = fromHash(toHash('own', own));
  assert.equal(back.key, 'own');
  back.narrow.forEach((n, k) => near(n, own[k], 0.001));
  near(sum(back.narrow), COMMA);
});

test('addresses that are not tunings are turned away', () => {
  const eleven = (n) => Array(11).fill(n).join(',');
  for (const bad of ['', '#', '#nonsense', '#constructor', '#own', '#own=', '#own=1,2', `#own=${eleven('x')}`, `#own=${eleven('')}`, `#own=${eleven(99)}`]) {
    assert.equal(fromHash(bad), null, bad);
  }
  assert.ok(fromHash(`#own=${eleven(12)}`));
  assert.deepEqual(fromHash(`#own=${eleven(1).replaceAll(',', '%2C')}`), fromHash(`#own=${eleven(1)}`));
});
