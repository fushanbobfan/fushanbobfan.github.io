import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TUNING_NOTES, stackText, chordText, chordRows, size, rateText, keyText, ownNote, lastText } from '../src/readout.js';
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
  for (const n of ['B', 'F♯', 'C♯']) assert.equal(major('vallotti', n), '21.5');
  const steps = ['G', 'D', 'A', 'E', 'B'].map((n) => Number(major('vallotti', n)));
  steps.slice(1).forEach((e, i) => assert.ok(e > steps[i]));
  assert.equal(major('kirnberger', 'C'), '0.0');
});

// Every number of cents in the prose is one the tuning has, or the comma's.
test('the notes quote no other numbers', () => {
  for (const [key, note] of Object.entries(TUNING_NOTES)) {
    const { narrow } = TUNINGS[key];
    const real = new Set(NAMES.flatMap((_, k) => Object.values(chordErrors(narrow, k)).map((e) => Math.abs(e).toFixed(1))));
    const quoted = note.match(/\d+\.\d/g) || [];
    for (const n of quoted) assert.ok(real.has(n), `${key}: ${n}`);
    if (!['equal', 'kirnberger'].includes(key)) assert.ok(quoted.length, key);
  }
  assert.match(TUNING_NOTES.equal, /2 cents narrow.*nearly 14 cents wide/);
  assert.match(TUNING_NOTES.meantone, /each give up 5\.4 cents.*twelfth is 35\.7 cents too wide/);
  assert.match(TUNING_NOTES.werckmeister, /3\.9 cents wide on C and F, and 21\.5 on F♯, C♯ and G♯/);
  assert.match(TUNING_NOTES.vallotti, /5\.9 cents wide on F, C and G .* 21\.5 on B, F♯ and C♯/);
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

test('the rate of beating is told in the terms that suit it', () => {
  assert.match(rateText(0), /holds steady/);
  assert.match(rateText(0.25), /one slow swell every 4\.0 seconds/);
  assert.match(rateText(6.93), /throb 6\.9 times a second/);
  assert.match(rateText(30), /too fast to count/);
});

test('a key and a tuning of one\'s own are described by their numbers', () => {
  assert.equal(keyText(TUNINGS.meantone.narrow, 0), 'In C the chords are C, F and G major, and all three have pure major thirds.');
  assert.match(keyText(TUNINGS.meantone.narrow, 5), /^In B the chords are B, E and F♯ major\. .* 27\.4 cents/);
  assert.match(ownNote(TUNINGS.werckmeister.narrow), /nearest to pure is on C, 3\.9 cents wide, and the furthest is on F♯, 21\.5 cents wide/);
  assert.match(ownNote(TUNINGS.equal.narrow), /^Your own\. Every major third is 13\.7 cents wide/);
  assert.match(lastText(TUNINGS.meantone.narrow), /from G♯ to E♭, comes out 35\.7 cents wide\. That is a wolf\./);
  assert.doesNotMatch(lastText(TUNINGS.equal.narrow), /wolf/);
});
