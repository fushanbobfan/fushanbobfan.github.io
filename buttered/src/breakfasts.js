// Many slices, each knocked off the table a little differently.
import { butterDown } from './fall.js';
import { MOST_OUT, ROWS, TALLEST, turns } from './map.js';

export const MANY = 200;

// A small generator, so that the same seed gives the same breakfasts.
function dice(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Any overhang a slice of this size can have, any push up to `hardest`, and friction from a smooth
// table to a rough one, all equally likely.
export function knocks({ size, hardest, seed }) {
  const roll = dice(seed);
  const between = (low, high) => low + (high - low) * roll();
  return Array.from({ length: MANY }, () => ({
    size,
    out: between(0.01, MOST_OUT) * size,
    speed: between(0, 1) * hardest,
    rub: between(0.15, 0.5),
  }));
}

// For every slice, whether it lands on its butter from each height of the map.
export const breakfasts = (setting) => knocks(setting).map((slice) => turns(slice).map(butterDown));

export const rowFor = (height) => Math.max(0, Math.min(ROWS - 1, Math.round((height * ROWS) / TALLEST) - 1));

// The share that lands on its butter, for every height.
export const shares = (sides) => Array.from({ length: ROWS }, (_, row) => sides.filter((side) => side[row]).length / sides.length);
