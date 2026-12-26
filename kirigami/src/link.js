// A sheet written into the page's address and read back.

import { DESIGNS } from './snips.js';
import { PAPERS } from './draw.js';

export const ARMS = [4, 5, 6, 8];
const LIMITS = { cuts: 200, points: 4000, reach: 5000, crossings: 1500 };
const GRAIN = 10;

// Cuts are kept to a tenth of a unit so that a link repeats them exactly.
const grain = (v) => (Math.round(v * GRAIN) + 0) / GRAIN;
export const settle = (path) => path.map(({ x, y }) => ({ x: grain(x), y: grain(y) }));
const word = (v) => Math.round(v * GRAIN).toString(36);

// Cutting along a scribble that crosses itself thousands of times would hold up the page.
function tangled(paths) {
  const lines = paths.flatMap((path) => path.slice(1).map((q, i) => [path[i], q]));
  const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  let crossings = 0;
  for (let i = 1; i < lines.length; i++) {
    const [a, b] = lines[i];
    for (let j = 0; j < i; j++) {
      const [c, d] = lines[j];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0 && ++crossings > LIMITS.crossings) return true;
    }
  }
  return false;
}

export function toHash({ arms, paper, design, cuts }) {
  const start = `#arms=${arms}&paper=${paper}`;
  if (design) return `${start}&design=${design}`;
  if (!cuts.length) return start;
  return `${start}&cuts=${cuts.map((path) => path.map(({ x, y }) => `${word(x)}.${word(y)}`).join('.')).join('_')}`;
}

function readCuts(text) {
  const paths = text.split('_').map((path) => {
    const numbers = path.split('.').map((text36) => (/^-?[0-9a-z]{1,4}$/.test(text36) ? parseInt(text36, 36) / GRAIN : NaN));
    return Array.from({ length: Math.ceil(numbers.length / 2) }, (_, i) => ({ x: numbers[2 * i], y: numbers[2 * i + 1] }));
  });
  const good = paths.length <= LIMITS.cuts && paths.flat().length <= LIMITS.points
    && paths.every((path) => path.length > 1 && path.every(({ x, y }) => Math.abs(x) <= LIMITS.reach && Math.abs(y) <= LIMITS.reach));
  return good && !tangled(paths) ? paths : null;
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
