// The page's sentences and table cells.

import { NAMES, COMMA, chordErrors, stacked } from './tuning.js';

export const TUNING_NOTES = {
  equal: 'Every fifth gives up a twelfth of the comma. All twelve keys come out alike, and none is pure: each fifth is '
    + '2 cents narrow, which is hard to hear, and each major third nearly 14 cents wide, which is not. '
    + 'Pianos today are tuned close to this.',
  pythagorean: 'Eleven fifths are pure and the last one, from G♯ to E♭, takes the whole comma. Tuners called a fifth '
    + 'like that the wolf, because it howls. The pure fifths have a price of their own: four of them in a row make a '
    + 'major third 21.5 cents wide.',
  meantone: 'Eleven fifths each give up 5.4 cents, just enough for four of them to land on a pure major third. Together '
    + 'they give up far more than one comma, so the twelfth is 35.7 cents too wide. Eight major chords sound sweet and '
    + 'four are out of bounds. Gioseffo Zarlino set the arithmetic out in 1571.',
  werckmeister: 'Four fifths share the comma, three of them next to each other. Every key can be played, but '
    + 'they differ: the major third is 3.9 cents wide on C and F, and 21.5 on F♯, C♯ and G♯. Andreas Werckmeister '
    + 'published it in 1691.',
  kirnberger: 'The four fifths from C to E make one pure major third, C to E, and all the others are pure or nearly so. '
    + 'Johann Kirnberger, a pupil of Bach, described it in a letter.',
  vallotti: 'The six fifths between white keys share the comma equally and the six that touch a black key are pure. Major '
    + 'thirds are 5.9 cents wide on F, C and G and widen with every step away, to 21.5 on B, F♯ and C♯. This is the version usually set today under the name of '
    + 'Francesco Vallotti, who divided a slightly different comma.',
};

export const size = (error) => {
  const e = Math.abs(error);
  return e < 0.05 ? 'pure' : `${e.toFixed(1)} cents ${error > 0 ? 'wide' : 'narrow'}`;
};

export function stackText(count) {
  if (!count) return 'Start on C and stack pure fifths, dropping back an octave whenever the dial comes round.';
  const above = stacked(count);
  if (count === 12) {
    return `Twelve fifths should bring you home to C. They land ${COMMA.toFixed(1)} cents above it, nearly a quarter of `
      + 'the step to the next key.';
  }
  const key = 100 * Math.round(above / 100);
  return `${count === 1 ? 'One fifth lands' : `${count} fifths land`} on ${NAMES[count]}, ${(above - key).toFixed(1)} `
    + 'cents above the evenly spaced key.';
}

export function chordText(narrow, k) {
  const { fifth, major } = chordErrors(narrow, k);
  const [root, up, third] = [NAMES[k], NAMES[(k + 1) % 12], NAMES[(k + 4) % 12]];
  return `${root} major: the fifth from ${root} to ${up} is ${size(fifth)}, and the major third from ${root} to ${third} `
    + `is ${size(major)}.`;
}

export function chordRows(narrow) {
  return NAMES.map((name, k) => {
    const { fifth, major, minor } = chordErrors(narrow, k);
    return [name, size(fifth), size(major), size(minor)];
  });
}
