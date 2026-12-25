import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUNING_NOTES, stackText, chordText, chordRows, size } from '../src/readout.js';
import { TUNINGS, NAMES, chordErrors } from '../src/tuning.js';

const major = (key, name) => chordErrors(TUNINGS[key].narrow, NAMES.indexOf(name)).major.toFixed(1);

test('every tuning has a note', () => {
  assert.deepEqual(Object.keys(TUNING_NOTES).sort(), Object.keys(TUNINGS).sort());
});

test('the numbers in the notes are the numbers of the tunings', () => {
  assert.equal(major('equal', 'C'), '13.7');
  assert.equal(major('pythagorean', 'C'), '21.5');
  for (const n of ['C', 'F']) assert.equal(major('werckmeister', n), '3.9');
  for (const n of ['F♯', 'C♯', 'G♯']) assert.equal(major('werckmeister', n), '21.5');
  for (const n of ['F', 'C', 'G']) assert.equal(major('vallotti', n), '5.9');
  for (const n of ['F♯', 'C♯']) assert.equal(major('vallotti', n), '21.5');
  const steps = ['G', 'D', 'A', 'E', 'B', 'F♯'].map((n) => Number(major('vallotti', n)));
  steps.slice(1).forEach((e, i) => assert.ok(e > steps[i]));
  assert.equal(major('kirnberger', 'C'), '0.0');
});

test('the stack is told step by step', () => {
  assert.match(stackText(0), /^Start on C/);
  assert.match(stackText(1), /^One fifth lands on G, 2\.0 cents above/);
  assert.match(stackText(4), /^4 fifths land on E, 7\.8 cents above/);
  assert.match(stackText(11), /^11 fifths land on F, 21\.5 cents above/);
  assert.match(stackText(12), /23\.5 cents above it/);
});

test('a chord is described by its own notes', () => {
  assert.equal(
    chordText(TUNINGS.meantone.narrow, 0),
    'C major: the fifth from C to G is 5.4 cents narrow, and the major third from C to E is pure.',
  );
  assert.equal(
    chordText(TUNINGS.pythagorean.narrow, 8),
    'G♯ major: the fifth from G♯ to E♭ is 23.5 cents narrow, and the major third from G♯ to C is 2.0 cents narrow.',
  );
});

test('the table has a row for every chord', () => {
  const rows = chordRows(TUNINGS.equal.narrow);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows[0], ['C', '2.0 cents narrow', '13.7 cents wide', '15.6 cents narrow']);
  assert.equal(size(0.01), 'pure');
});
