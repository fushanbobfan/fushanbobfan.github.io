// A stack with one brick to a row. Lengths are in bricks, x is measured from the edge of the
// table, positive over the drop, and bricks are counted from the top.

// `steps[k]` is how far brick k sticks out past the brick under it; the last one, past the table.
// Returns the middle of every brick.
export function middles(steps) {
  const xs = new Array(steps.length);
  let x = -0.5;
  for (let k = steps.length - 1; k >= 0; k -= 1) {
    x += steps[k];
    xs[k] = x;
  }
  return xs;
}

export const reachOf = (steps) => Math.max(...middles(steps)) + 0.5;

// What holds up the top k + 1 bricks: the stretch where they rest on the brick below, and
// where their weight acts. `spare` is how far that is inside the stretch.
export function seams(steps) {
  const xs = middles(steps);
  let sum = 0;
  return xs.map((x, k) => {
    sum += x;
    const under = k + 1 < xs.length ? xs[k + 1] : null;
    const from = under === null ? x - 0.5 : Math.max(x, under) - 0.5;
    const to = under === null ? Math.min(x + 0.5, 0) : Math.min(x, under) + 0.5;
    const weight = sum / (k + 1);
    return { from, to, weight, spare: Math.min(weight - from, to - weight) };
  });
}

// The best lean stands with nothing to spare, so forgive the rounding.
const SLIP = 1e-9;

// The seam furthest beyond its edge, or -1 for a stack that stands. Of several as far out as
// each other, the lowest, which carries the others.
export function weakest(steps) {
  const spare = seams(steps).map((seam) => seam.spare);
  const least = Math.min(...spare);
  return least < -SLIP ? spare.findLastIndex((room) => room < least + SLIP) : -1;
}

export const allGive = (steps) => seams(steps).every(({ spare }) => spare < -SLIP);

// The furthest a stack like this can reach: a half, a quarter, a sixth, an eighth and so on.
// `share` scales every step.
export const bestLean = (bricks, share = 1) => Array.from({ length: bricks }, (_, k) => share / (2 * (k + 1)));

export const bestReach = (bricks) => bestLean(bricks).reduce((sum, step) => sum + step, 0);

const EULER = 0.5772156649015329;

// How many bricks the best lean needs to reach past `reach` brick lengths.
export function bricksFor(reach) {
  if (reach > 5) return Math.round(Math.exp(2 * reach - EULER));
  let bricks = 0;
  for (let sum = 0; sum <= reach; sum += 1 / (2 * bricks)) bricks += 1;
  return bricks;
}
