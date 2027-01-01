// The landing for every height of the table at once, along one of the sliders.
import { butterDown, flying, landing, tip } from './fall.js';

export const TALLEST = 3;
export const COLUMNS = 80;
export const ROWS = 150;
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

// The stretches of the slider on which the butter stays up at this height, as pairs of ends.
export function saved(axis, slice, height) {
  const [low, high] = AXES[axis](slice);
  const up = (value) => !butterDown(landing(tip({ ...slice, [axis]: value }), height).turn);
  // Between a value that saves it and one that does not, halve the gap.
  const border = (a, b) => {
    let [yes, no] = up(a) ? [a, b] : [b, a];
    for (let i = 0; i < 9; i += 1) {
      const mid = (yes + no) / 2;
      if (up(mid)) yes = mid;
      else no = mid;
    }
    return yes;
  };
  const values = Array.from({ length: COLUMNS }, (_, i) => valueOf(axis, slice, i));
  const sides = values.map(up);
  const found = [];
  sides.forEach((side, i) => {
    if (!side) return;
    if (i === 0) found.push([low, high]);
    else if (!sides[i - 1]) found.push([border(values[i - 1], values[i]), high]);
    if (i < COLUMNS - 1 && !sides[i + 1]) found[found.length - 1][1] = border(values[i], values[i + 1]);
  });
  return found;
}
