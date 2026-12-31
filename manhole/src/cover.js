// A thin cover stood on its edge over its own hole. The hole is a little smaller, by the lip that
// the cover rests on.
import { edge, width } from './shape.js';

export const HOLE = 0.95;

// The longest straight line across the shape in a direction. Every pair of parallel edges it must
// fit between allows only so much, and the tightest pair allows exactly that much. That is the pair
// it meets squarely, as in every shape of equal widths, or else a pair of straight sides.
export function longest(shape, way) {
  return [way, ...shape.arcs.map(({ from }) => from)].reduce((least, angle) => {
    const slant = Math.abs(Math.cos(angle - way));
    return slant > 1e-9 ? Math.min(least, width(shape, angle) / slant) : least;
  }, Infinity);
}

// `stood` is the way across the cover that lies level, `way` the direction it points over the hole.
export function trial(shape, stood, way) {
  const cover = width(shape, stood);
  const hole = HOLE * longest(shape, way);
  return { cover, hole, falls: cover < hole };
}

// Halfway along that longest line. In a shape of equal widths it runs between the two points that
// face its ends; the square is the same from both sides.
export function halfway(shape, way) {
  if (shape.arcs.length === 4) return [0, 0];
  const [a, b] = [edge(shape, way), edge(shape, way + Math.PI)];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

// The cover at its narrowest over the hole at its widest.
export function bestTry(shape) {
  const ways = Array.from({ length: 180 }, (_, i) => (i * Math.PI) / 180);
  const pick = (score) => ways.reduce((best, way) => (score(way) > score(best) + 1e-9 ? way : best));
  return { stood: pick((way) => -width(shape, way)), way: pick((way) => longest(shape, way)) };
}
