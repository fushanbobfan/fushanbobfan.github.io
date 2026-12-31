// A shape of equal widths turning inside a square as wide as itself. It touches all four sides
// at every angle, and what it passes over is cut away. The square runs from 0 to 1 both ways.
import { TURN, outline, reach } from './shape.js';
import { carry } from './roll.js';

// Where the shape's own origin is once it has turned clockwise by an angle.
export const seat = (shape, turned) => ({ x: reach(shape, turned + Math.PI), y: reach(shape, turned - Math.PI / 2) });

export const bit = (points, shape, turned) => {
  const spot = seat(shape, turned);
  return points.map((point) => carry(point, spot, turned));
};

// How deep the uncut part of the lower left corner is, column by column, from the side to the
// middle, once the shape has turned from one angle to another.
export function left(shape, from = 0, to = TURN, columns = 500, steps = 720) {
  const depth = new Float64Array(columns).fill(1);
  const points = outline(shape, Math.PI / 120);
  const place = (i) => (i + 0.5) / (2 * columns);
  const pare = ([ax, ay], [bx, by]) => {
    const [low, high] = ax < bx ? [ax, bx] : [bx, ax];
    if (low > 0.5 || (ay > 0.5 && by > 0.5)) return;
    for (let k = Math.max(0, Math.ceil(low * 2 * columns - 0.5)); k < columns && place(k) < high; k += 1) {
      depth[k] = Math.min(depth[k], ay + ((place(k) - ax) / (bx - ax)) * (by - ay));
    }
  };
  let before = null;
  for (let step = 0; step <= steps; step += 1) {
    const now = bit(points, shape, from + ((to - from) * step) / steps);
    now.forEach((point, i) => {
      pare(point, now[(i + 1) % now.length]);
      // A sharp corner also cuts on its way from one step to the next.
      if (before) pare(before[i], point);
    });
    before = now;
  }
  return depth;
}

// The share of the square cut in a full turn. A quarter turn takes each corner to the next, so all
// four end up alike.
export function share(shape) {
  const depth = left(shape);
  return 1 - (4 * depth.reduce((sum, value) => sum + value, 0)) / (2 * depth.length);
}
