// The landing for every height of the table at once, along one of the sliders.
import { butterDown, flying, landing, tip } from './fall.js';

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

// How finely each slider can be set, as steps to a metre, a metre a second or a metre.
export const FINE = { out: 10000, speed: 100, size: 1000 };

// The stretches of the slider on which the butter stays up at this height, as pairs of ends. Bands can
// be narrower than a column of the map, so every value that can be set is tried.
export function saved(axis, slice, height) {
  const [low, high] = AXES[axis](slice);
  const fine = FINE[axis];
  const [first, last] = [Math.ceil(low * fine - 1e-6), Math.floor(high * fine + 1e-6)];
  const found = [];
  let before = false;
  for (let i = first; i <= last; i += 1) {
    const up = !butterDown(landing(tip({ ...slice, [axis]: i / fine }), height).turn);
    const here = i === last ? high : i / fine;
    if (up && !before) found.push([i === first ? low : i / fine, here]);
    else if (up) found.at(-1)[1] = here;
    before = up;
  }
  return found;
}
