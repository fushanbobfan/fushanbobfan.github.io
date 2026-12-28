// Piles with any number of bricks to a row: where a brick lands, and a few to start from.
import { THICK } from './fall.js';
import { carry } from './balance.js';

export const ROWS = 8;
export const MOST = 16;
export const REACH = { least: -2.4, most: 3 };

const overlap = (a, b) => Math.abs(a - b) < 1 - 1e-9;
const clamp = (value, least, most) => Math.max(least, Math.min(most, value));

export const heights = (bricks) => bricks.map(({ x, row }) => ({ x, y: (row + 0.5) * THICK }));
export const furthest = (bricks) => bricks.reduce((most, { x }) => Math.max(most, x + 0.5), 0);
export const rowNear = (y) => clamp(Math.round(y / THICK - 0.5), 0, ROWS - 1);

// The free place in a row that is nearest to x, or null when the row is full.
function nearest(others, x, row) {
  const taken = others.filter((other) => other.row === row).map((other) => other.x);
  const free = [x, ...taken.flatMap((at) => [at - 1, at + 1])]
    .filter((at) => at >= REACH.least && at <= REACH.most && !taken.some((other) => overlap(at, other)));
  return free.length ? free.reduce((best, at) => (Math.abs(at - x) < Math.abs(best - x) ? at : best)) : null;
}

// Where a brick let go at x in some row comes to rest among the others. It makes room for
// itself beside a neighbour, or goes one up where it would have to move too far.
export function land(others, wanted, row) {
  const x = clamp(wanted, REACH.least, REACH.most);
  let at = null;
  let on = row;
  for (; on < ROWS; on += 1) {
    at = nearest(others, x, on);
    if (at !== null && Math.abs(at - x) <= 0.5) break;
  }
  if (on === ROWS) return null;
  while (on > 0 && !others.some((other) => other.row === on - 1 && overlap(at, other.x))) on -= 1;
  return { x: at, row: on };
}

// The next place up (way 1) or down (way -1) for a brick, moving aside no more than it must.
export function shift(others, { x, row }, way) {
  for (const most of [1e-9, 0.5]) {
    for (let on = row + way; on >= 0 && on < ROWS; on += way) {
      const spot = land(others, x, on);
      if (spot && (spot.row - row) * way > 0 && Math.abs(spot.x - x) <= most) return spot;
    }
  }
  return null;
}

// Whether bricks lie clear of each other, each on the table's level or over another brick.
// A pile read back from a link is off by a hair.
export const sound = (bricks) => bricks.every((a, i) => bricks.every((b, k) => i === k || a.row !== b.row || Math.abs(a.x - b.x) > 1 - 1e-7)
  && (a.row === 0 || bricks.some((b) => b.row === a.row - 1 && overlap(a.x, b.x))));

// Where a new brick goes: as low as there is room, well back from the edge and where the pile
// can bear it. Null if there is no such place.
export function spare(bricks) {
  const spots = [];
  for (let x = REACH.least; x <= -0.5; x += 0.1) {
    const spot = land(bricks, x, 0);
    if (spot && spot.x <= -0.5) spots.push(spot);
  }
  spots.sort((a, b) => a.row - b.row);
  return spots.find((spot) => carry([...bricks, spot]).stands) ?? null;
}

const pile = (...rows) => rows.flatMap((xs, row) => xs.map((x) => ({ x, row })));

// A row of bricks side by side, with its middle over the edge.
const centred = (count) => Array.from({ length: count }, (_, i) => i - (count - 1) / 2);

export const PILES = {
  two: { name: 'Two on one', bricks: pile([0], [-0.5, 0.5]) },
  four: { name: 'Best of four', bricks: pile([0.02144661], [-0.66273864, 0.66789322], [-0.02660108]) },
  five: { name: 'Best of five', bricks: pile([-0.14800589], [-0.71896958, 0.30455474], [-0.242134, 0.80455474]) },
  triangle: { name: 'Triangle', bricks: pile([-1.4], [-1.9, -0.9], [-2.4, -1.4, -0.4]) },
  diamond: { name: 'Diamond', bricks: pile(...[1, 2, 3, 4, 3, 2, 1].map(centred)) },
};
