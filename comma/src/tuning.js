// Twelve notes tuned by a chain of fifths, measured in cents (1200 to the octave).

export const cents = (ratio) => 1200 * Math.log2(ratio);

export const PURE = { fifth: cents(3 / 2), major: cents(5 / 4), minor: cents(6 / 5) };

// Twelve pure fifths less seven octaves.
export const COMMA = 12 * PURE.fifth - 7 * 1200;
// Four pure fifths, less two octaves, less a pure major third.
export const SYNTONIC = 4 * PURE.fifth - 2400 - PURE.major;

// The notes in order of fifths. The last fifth, F to C, closes the circle.
export const NAMES = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'E♭', 'B♭', 'F'];
export const MIDDLE_C = 440 * 2 ** (-9 / 12);

const at = (k) => ((k % 12) + 12) % 12;
const chain = (gives) => Array.from({ length: 12 }, (_, k) => gives[k] ?? 0);
const Q = SYNTONIC / 4;

// `narrow[k]` is how many cents the fifth above note k falls short of pure.
export const TUNINGS = {
  equal: { name: 'Equal temperament', narrow: Array(12).fill(COMMA / 12) },
  pythagorean: { name: 'Pythagorean', narrow: chain({ 8: COMMA }) },
  meantone: {
    name: 'Quarter-comma meantone',
    narrow: Array.from({ length: 12 }, (_, k) => (k === 8 ? COMMA - 11 * Q : Q)),
  },
  werckmeister: {
    name: 'Werckmeister III',
    narrow: chain({ 0: COMMA / 4, 1: COMMA / 4, 2: COMMA / 4, 5: COMMA / 4 }),
  },
  kirnberger: { name: 'Kirnberger III', narrow: chain({ 0: Q, 1: Q, 2: Q, 3: Q, 6: COMMA - SYNTONIC }) },
  vallotti: {
    name: 'Vallotti',
    narrow: chain({ 11: COMMA / 6, 0: COMMA / 6, 1: COMMA / 6, 2: COMMA / 6, 3: COMMA / 6, 4: COMMA / 6 }),
  },
};

const taken = (narrow, from, count) => {
  let sum = 0;
  for (let i = 0; i < count; i++) sum += narrow[at(from + i)];
  return sum;
};

// Cents from pure for the intervals of the major chord on note k: positive is wide.
// A major third is four fifths up; the minor third on top of it is three fifths down.
export function chordErrors(narrow, k) {
  const fifth = -narrow[at(k)];
  const major = SYNTONIC - taken(narrow, k, 4);
  return { fifth, major, minor: fifth - major };
}

// Cents above C of note k, inside one octave. C itself is 0.
export function pitch(narrow, k) {
  const n = at(k);
  const up = n * PURE.fifth - taken(narrow, 0, n);
  return up - 1200 * Math.floor(up / 1200 + 1e-9);
}

// Cents above C after stacking `count` pure fifths and dropping whole octaves.
export function stacked(count) {
  const up = count * PURE.fifth;
  return up - 1200 * Math.floor(up / 1200);
}

export const frequency = (above, base = MIDDLE_C) => base * 2 ** (above / 1200);

// The major chord on note k as cents above C, closed up over its root.
export function chord(narrow, k) {
  const root = pitch(narrow, k);
  const { fifth, major } = chordErrors(narrow, k);
  return [root, root + PURE.major + major, root + PURE.fifth + fifth];
}
export function pureChord(narrow, k) {
  const root = pitch(narrow, k);
  return [root, root + PURE.major, root + PURE.fifth];
}
