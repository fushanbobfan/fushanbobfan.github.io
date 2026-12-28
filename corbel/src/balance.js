// Whether bricks piled any way at all stay up. Bricks are { x, row }, with row 0 on the table
// and x the middle, measured from the edge of the table as in stack.js.
//
// Two bricks that touch can push on each other anywhere along the stretch they share, which
// comes to a push at each end of it. A pile stays up if some set of pushes, none of them
// pulling, carries the weight of every brick without turning it.

const TOUCH = 1e-7;

// The stretches where something rests on something: `over` on `under`, which is -1 for the table.
export function contacts(bricks) {
  const found = [];
  bricks.forEach((brick, over) => {
    const share = (under, from, to) => { if (to - from > TOUCH) found.push({ over, under, from, to }); };
    if (brick.row === 0) share(-1, brick.x - 0.5, Math.min(0, brick.x + 0.5));
    else {
      bricks.forEach((other, under) => {
        if (other.row === brick.row - 1) share(under, Math.max(brick.x, other.x) - 0.5, Math.min(brick.x, other.x) + 0.5);
      });
    }
  });
  return found;
}

// Of the many ways to share out the load, lean a hair towards the one with the smallest pushes.
const EVEN = 1e-8;

// Solve the square system `rows * x = right`, whose matrix is symmetric and positive.
function solve(rows, right) {
  const size = right.length;
  const low = rows.map((row) => Float64Array.from(row));
  const x = Float64Array.from(right);
  for (let i = 0; i < size; i += 1) {
    for (let j = 0; j <= i; j += 1) {
      let sum = low[i][j];
      for (let k = 0; k < j; k += 1) sum -= low[i][k] * low[j][k];
      low[i][j] = i === j ? Math.sqrt(Math.max(sum, 1e-300)) : sum / low[j][j];
    }
  }
  for (let i = 0; i < size; i += 1) {
    for (let k = 0; k < i; k += 1) x[i] -= low[i][k] * x[k];
    x[i] /= low[i][i];
  }
  for (let i = size - 1; i >= 0; i -= 1) {
    for (let k = i + 1; k < size; k += 1) x[i] -= low[k][i] * x[k];
    x[i] /= low[i][i];
  }
  return x;
}

// The least squares answer with no negative parts, after Lawson and Hanson. `columns` holds the
// matrix column by column.
export function leastSquares(columns, right) {
  const count = columns.length;
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const gram = columns.map((a, i) => columns.map((b, j) => dot(a, b) + (i === j ? EVEN : 0)));
  const aim = columns.map((a) => dot(a, right));
  let x = new Float64Array(count);
  const used = [];
  for (let round = 0; round < 10 * count + 10; round += 1) {
    // Bring in the push that would help most.
    let best = -1;
    let most = 1e-10;
    for (let i = 0; i < count; i += 1) {
      if (used.includes(i)) continue;
      const gain = aim[i] - dot(gram[i], x);
      if (gain > most) [best, most] = [i, gain];
    }
    if (best < 0) break;
    used.push(best);
    for (;;) {
      const next = solve(used.map((i) => used.map((j) => gram[i][j])), used.map((i) => aim[i]));
      // Walk towards the answer for these pushes, and drop any that would turn into a pull.
      let part = 1;
      used.forEach((i, k) => { if (next[k] <= 0) part = Math.min(part, x[i] / (x[i] - next[k])); });
      const walked = new Float64Array(count);
      used.forEach((i, k) => { walked[i] = x[i] + part * (next[k] - x[i]); });
      x = walked;
      if (part === 1) break;
      for (let k = used.length - 1; k >= 0; k -= 1) {
        if (next[k] <= 0 && x[used[k]] < 1e-12) {
          x[used[k]] = 0;
          used.splice(k, 1);
        }
      }
    }
  }
  return x;
}

// The pushes, in brick weights, and for every brick how far they are from holding it.
export function carry(bricks) {
  const found = contacts(bricks);
  const columns = [];
  const pushes = [];
  for (const { over, under, from, to } of found) {
    for (const at of [from, to]) {
      const column = new Float64Array(2 * bricks.length);
      column[2 * over] = 1;
      column[2 * over + 1] = at - bricks[over].x;
      if (under >= 0) {
        column[2 * under] = -1;
        column[2 * under + 1] = bricks[under].x - at;
      }
      columns.push(column);
      pushes.push({ over, under, at });
    }
  }
  const right = Float64Array.from({ length: 2 * bricks.length }, (_, i) => (i % 2 ? 0 : 1));
  const sizes = leastSquares(columns, right);
  const left = right.map((value, i) => value - columns.reduce((sum, column, k) => sum + column[i] * sizes[k], 0));
  const lacks = bricks.map((_, i) => Math.hypot(left[2 * i], left[2 * i + 1]));
  return { pushes: pushes.map((push, k) => ({ ...push, size: sizes[k] })), lacks, stands: Math.max(...lacks) < 1e-5 };
}
