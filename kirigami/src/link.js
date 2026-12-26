// A sheet written into the page's address and read back.

import { DESIGNS } from './snips.js';
import { PAPERS } from './draw.js';

export const ARMS = [4, 5, 6, 8];
const LIMITS = { cuts: 200, points: 4000, reach: 5000 };

// Cuts are kept on whole numbers so that a link repeats them exactly.
export const settle = (path) => path.map(({ x, y }) => ({ x: Math.round(x) + 0, y: Math.round(y) + 0 }));

export function toHash({ arms, paper, design, cuts }) {
  const start = `#arms=${arms}&paper=${paper}`;
  if (design) return `${start}&design=${design}`;
  if (!cuts.length) return start;
  return `${start}&cuts=${cuts.map((path) => path.map(({ x, y }) => `${x.toString(36)}.${y.toString(36)}`).join('.')).join('_')}`;
}

function readCuts(text) {
  const paths = text.split('_').map((path) => {
    const numbers = path.split('.').map((word) => (/^-?[0-9a-z]{1,4}$/.test(word) ? parseInt(word, 36) : NaN));
    return Array.from({ length: Math.ceil(numbers.length / 2) }, (_, i) => ({ x: numbers[2 * i], y: numbers[2 * i + 1] }));
  });
  const good = paths.length <= LIMITS.cuts && paths.flat().length <= LIMITS.points
    && paths.every((path) => path.length > 1 && path.every(({ x, y }) => Math.abs(x) <= LIMITS.reach && Math.abs(y) <= LIMITS.reach));
  return good ? paths : null;
}

// { arms, paper, design, cuts }, or null for anything that is not a sheet.
export function fromHash(hash) {
  const said = new URLSearchParams(hash.replace(/^#/, ''));
  const arms = Number(said.get('arms'));
  const paper = said.get('paper') ?? 'red';
  const design = said.get('design');
  if (!ARMS.includes(arms) || !Object.hasOwn(PAPERS, paper)) return null;
  if (design !== null) return Object.hasOwn(DESIGNS, design) ? { arms, paper, design, cuts: [] } : null;
  const cuts = said.has('cuts') ? readCuts(said.get('cuts')) : [];
  return cuts && { arms, paper, design: null, cuts };
}
