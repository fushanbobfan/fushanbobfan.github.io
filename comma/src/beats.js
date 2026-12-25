// Two notes beat where their overtones nearly meet.

import { NAMES, chordErrors, pitch, frequency } from './tuning.js';

// How many overtones a note has, counting the note itself, and how loud each is.
export const OVERTONES = 10;
export const loudness = (n) => 1 / n;

// upper : lower = up : low, so overtone `up` of the lower note meets overtone
// `low` of the upper one.
export const INTERVALS = {
  fifth: { name: 'fifth', up: 3, low: 2, steps: 1 },
  major: { name: 'major third', up: 5, low: 4, steps: 4 },
  minor: { name: 'minor third', up: 6, low: 5, steps: -3 },
};

export function pair(interval, lower, off) {
  const { up, low } = INTERVALS[interval];
  const upper = (lower * up / low) * 2 ** (off / 1200);
  return { lower, upper, meet: [up * lower, low * upper], rate: Math.abs(low * upper - up * lower) };
}

// Loudness of the shared overtone at a phase counted in beats, 1 at its fullest.
export function swell(interval, phase) {
  const { up, low } = INTERVALS[interval];
  const [a, b] = [loudness(up), loudness(low)];
  return Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(2 * Math.PI * phase)) / (a + b);
}

// Overtones of the two notes, and whether each has a partner meant to coincide with it.
export function overtones(interval, lower, off) {
  const { up, low } = INTERVALS[interval];
  const { upper } = pair(interval, lower, off);
  const list = (f, every) => Array.from({ length: OVERTONES }, (_, i) => {
    const n = i + 1;
    return { n, f: n * f, size: loudness(n), shared: n % every === 0 && (n / every) * Math.max(up, low) <= OVERTONES };
  });
  return { lower: list(lower, up), upper: list(upper, low) };
}

// The interval above note k in a tuning: its lower note in Hz and its error in cents.
export function inTuning(narrow, k, interval, octave = 0) {
  // The minor third above k tops the major chord that has k as its own third, four fifths back.
  const off = interval === 'minor' ? chordErrors(narrow, k - 4).minor : chordErrors(narrow, k)[interval];
  const above = NAMES[(k + INTERVALS[interval].steps + 12) % 12];
  return { lower: frequency(pitch(narrow, k) + 1200 * octave), off, names: [NAMES[k], above] };
}
