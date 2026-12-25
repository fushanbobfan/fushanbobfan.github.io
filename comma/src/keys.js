// The same three chords in every key, and tunings of one's own.

import { COMMA, chordErrors, pitch } from './tuning.js';

// Keys in order of fifths with C in the middle, flats to the left and sharps to the right.
export const ORDER = [8, 9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7];

// Home, away, further away, home: semitones from the keynote, bass first.
export const CADENCE = [[-12, 0, 4, 7], [-7, 0, 5, 9], [-5, -1, 2, 7], [-12, 0, 4, 7]];

// The note `semitones` from keynote k, in cents above middle C, as the tuning has it.
export function placed(narrow, k, semitones) {
  const fifths = (((7 * semitones) % 12) + 12) % 12;
  const own = pitch(narrow, k);
  const keynote = own > 650 ? own - 1200 : own;
  const near = keynote + 100 * semitones;
  const p = pitch(narrow, k + fifths);
  return p + 1200 * Math.round((near - p) / 1200);
}

export const cadence = (narrow, k) => CADENCE.map((chord) => chord.map((s) => placed(narrow, k, s)));

// How far the major thirds of a key's three chords are from pure, on average.
export function harshness(narrow, k) {
  const off = (j) => Math.abs(chordErrors(narrow, j).major);
  return (off(k - 1) + off(k) + off(k + 1)) / 3;
}

// Eleven fifths can be set at will; the last, from G sharp to E flat, gets what is left.
export const LAST = 8;

export function withFifth(narrow, k, gives) {
  const next = [...narrow];
  if (k === LAST) return next;
  next[k] = gives;
  next[LAST] = 0;
  next[LAST] = COMMA - next.reduce((a, b) => a + b);
  return next;
}
