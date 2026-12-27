// Starting from the road: the wheel that rides level over a given row of bumps.
import { N, STEP, TURN, trim } from './wheel.js';

// Height of the road between two tops, one bump long: 1 at a top and 0 at the bottom of a dip.
export const ROADS = {
  waves: { name: 'Waves', height: (u) => (1 + Math.cos(TURN * u)) / 2 },
  zigzag: { name: 'Zigzag', height: (u) => Math.abs(1 - 2 * u) },
  humps: { name: 'Round humps', height: (u) => Math.abs(Math.cos(Math.PI * u)) },
  hollows: { name: 'Round hollows', height: (u) => 1 - Math.sin(Math.PI * u) },
};

const GRID = 4000;

// The angle turned by each point of one bump, with the axle `gap` above the tops: the axle
// goes dx while the wheel turns dx over the depth.
function turning(height, steep, gap) {
  const pace = (k) => 1 / (gap + steep * (1 - height(k / GRID)));
  const turned = new Float64Array(GRID + 1);
  let before = pace(0);
  for (let k = 1; k <= GRID; k += 1) {
    const after = pace(k);
    turned[k] = turned[k - 1] + (before + after) / 2 / GRID;
    before = after;
  }
  return turned;
}

// The wheel comes back to where it started only if every bump takes a whole share of a turn,
// which fixes how high the axle has to be. `steep` is the height of a bump over its length.
export function wheelFor(shape, bumps, steep) {
  const { height } = ROADS[shape];
  const share = TURN / bumps;
  let low = 0;
  let high = bumps;
  for (let k = 0; k < 50; k += 1) {
    const middle = (low + high) / 2;
    if (turning(height, steep, middle)[GRID] > share) low = middle;
    else high = middle;
  }
  const gap = high;
  const turned = turning(height, steep, gap);
  const each = N / bumps;
  const wheel = new Float64Array(N);
  let k = 0;
  for (let i = 0; i < each; i += 1) {
    const angle = i * STEP * (turned[GRID] / share);
    while (turned[k + 1] < angle) k += 1;
    const u = (k + (angle - turned[k]) / (turned[k + 1] - turned[k])) / GRID;
    const depth = gap + steep * (1 - height(u));
    for (let b = 0; b < bumps; b += 1) wheel[b * each + i] = depth;
  }
  return trim(wheel);
}
