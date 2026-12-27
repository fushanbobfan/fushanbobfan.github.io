// The road touches the wheel straight below the axle. Elsewhere the two may still collide.
import { N, STEP, radiusAt } from './wheel.js';
import { depthAt } from './road.js';

// Corners and sides of the listed wheels fall on every such sample.
const TURNS = 8;
const RIM = 2;

// Less than this is rounding, beside a wheel of radius about 1.
export const TOUCH = 0.002;

// How deep the wheel cuts into its road with the axle at a distance and the wheel turned to
// match, and at which angle ahead of the lowest point.
export function cutAt(wheel, road, distance, turn) {
  // Look at whole samples, where the corners are.
  const lead = Math.ceil(turn / STEP - 1e-6) * STEP - turn;
  let worst = { depth: 0, angle: 0 };
  for (let k = RIM - N / 4; k < N / 4; k += RIM) {
    const angle = k * STEP + lead;
    const r = radiusAt(wheel, turn + angle);
    const depth = r * Math.cos(angle) - depthAt(road, distance + r * Math.sin(angle));
    if (depth > worst.depth) worst = { depth, angle };
  }
  return worst;
}

// The deepest cut during one turn, and how far the wheel has turned then.
export function deepestCut(wheel, road) {
  let worst = { depth: 0, turn: 0 };
  for (let i = 0; i < N; i += TURNS) {
    const { depth } = cutAt(wheel, road, road.x[i], i * STEP);
    if (depth > worst.depth) worst = { depth, turn: i * STEP };
  }
  return worst;
}
