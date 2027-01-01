// The landing for every height of the table at once, along one of the sliders.
import { flying, landing, tip } from './fall.js';

export const TALLEST = 3;
export const COLUMNS = 80;
// One row for every centimetre.
export const ROWS = 300;
// How far the middle may hang out, as a share of the slice's length.
export const MOST_OUT = 0.4;

// What can lie along the bottom of the map, in the units of `tip`.
export const AXES = {
  out: ({ size }) => [0.001, MOST_OUT * size],
  speed: () => [0, 2],
  // A shorter slice would not reach that far out.
  size: ({ out }) => [Math.max(0.02, out / MOST_OUT), 0.2],
};

export const heightOf = (row) => ((row + 1) * TALLEST) / ROWS;
export const valueOf = (axis, slice, column) => {
  const [low, high] = AXES[axis](slice);
  return low + ((high - low) * column) / (COLUMNS - 1);
};

// The turn at which a slice lands from each height. One fall is enough for all of them: a floor is
// met when the lowest edge first gets that far down.
export function turns(slice) {
  const tipped = tip(slice);
  const found = [];
  let [deep, turn] = [0, 0];
  const pass = (spot) => {
    const low = spot.y + tipped.half * Math.abs(Math.sin(spot.turn));
    while (found.length < ROWS && heightOf(found.length) <= low) {
      found.push(turn + ((spot.turn - turn) * (heightOf(found.length) - deep)) / (low - deep));
    }
    [deep, turn] = [low, spot.turn];
  };
  tipped.path.forEach(pass);
  for (let after = 0.001; found.length < ROWS; after += 0.001) pass(flying(tipped, after));
  return found;
}

export function chart(axis, slice) {
  return Array.from({ length: COLUMNS }, (_, i) => turns({ ...slice, [axis]: valueOf(axis, slice, i) }));
}

// Where between two values the turn is largest, or smallest if `sign` is -1.
function summit(at, low, high, sign) {
  let [a, b] = [low, high];
  for (let i = 0; i < 16; i += 1) {
    const [left, right] = [a + (b - a) / 3, b - (b - a) / 3];
    if (sign * at(left) > sign * at(right)) b = right;
    else a = left;
  }
  return (a + b) / 2;
}

// The stretches of the slider on which the butter stays up at this height, as pairs of ends.
export function saved(axis, slice, height) {
  const at = (value) => landing(tip({ ...slice, [axis]: value }), height).turn;
  // Counts the changes of side on the way to a turn. Even is butter up.
  const band = (turn) => Math.floor(turn / Math.PI + 0.5);
  const borders = [];
  // Halve the gap until at most one change is left in it, and then until that is found.
  const look = (a, from, b, to, depth) => {
    if (from === to) return;
    if (depth === 0) {
      if ((from - to) % 2) borders.push(from % 2 ? b : a);
      return;
    }
    const mid = (a + b) / 2;
    const there = band(at(mid));
    look(a, from, mid, there, depth - 1);
    look(mid, there, b, to, depth - 1);
  };
  const columns = Array.from({ length: COLUMNS }, (_, i) => valueOf(axis, slice, i));
  const landed = columns.map(at);
  // The turn may rise over a limit and fall back between two columns, so look at its peaks and dips too.
  const values = columns.flatMap((value, i) => {
    const [before, after] = [landed[i] - landed[i - 1], landed[i + 1] - landed[i]];
    return before * after <= 0 ? [value, summit(at, columns[i - 1], columns[i + 1], before > 0 || after < 0 ? 1 : -1)] : [value];
  }).sort((a, b) => a - b);
  const bands = values.map((value) => band(at(value)));
  for (let i = 1; i < values.length; i += 1) look(values[i - 1], bands[i - 1], values[i], bands[i], 12);
  if (bands[0] % 2 === 0) borders.unshift(values[0]);
  if (bands.at(-1) % 2 === 0) borders.push(values.at(-1));
  return Array.from({ length: borders.length / 2 }, (_, i) => borders.slice(2 * i, 2 * i + 2));
}
