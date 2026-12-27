// A wheel drawn by hand: the lengths of 24 spokes, with a smooth rim through their ends.
import { N, TURN, sample, wrap } from './wheel.js';

export const SPOKES = 24;
export const SHORTEST = 0.35;
export const LONGEST = 1.7;

const EACH = TURN / SPOKES;
const spoke = (k) => ((k % SPOKES) + SPOKES) % SPOKES;
export const settle = (length) => Math.round(Math.min(LONGEST, Math.max(SHORTEST, length)) * 100) / 100;

// The spokes of a wheel that is already there, made smaller if its longest would not fit.
// Corners between two spokes are lost.
export function spokesOf(wheel) {
  const scale = Math.min(1, LONGEST / Math.max(...wheel));
  return Array.from({ length: SPOKES }, (_, k) => settle(wheel[wrap((k * N) / SPOKES)] * scale));
}

export function rimThrough(spokes) {
  return sample((angle) => {
    const at = angle / EACH;
    const k = Math.floor(at + 1e-9);
    const t = at - k;
    const [a, b, c, d] = [-1, 0, 1, 2].map((step) => spokes[spoke(k + step)]);
    const r = b + (t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) / 2;
    return Math.min(LONGEST, Math.max(SHORTEST, r));
  });
}

// Move the rim to where the pointer went, from one place to the next, the short way round.
export function drag(spokes, from, to) {
  const next = [...spokes];
  const start = from.angle / EACH;
  const sweep = Math.atan2(Math.sin(to.angle - from.angle), Math.cos(to.angle - from.angle)) / EACH;
  const end = start + sweep;
  for (let k = Math.ceil(Math.min(start, end)); k <= Math.max(start, end); k += 1) {
    const part = sweep ? (k - start) / sweep : 1;
    next[spoke(k)] = settle(from.radius + (to.radius - from.radius) * part);
  }
  // The nearest spoke follows the pointer even between two of them.
  next[spoke(Math.round(end))] = settle(to.radius);
  return next;
}
