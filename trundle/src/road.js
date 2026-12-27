// Roads on which an axle rides level, and the bumpy ride of the same wheel on flat ground.
import { N, STEP, TURN, radiusAt, wrap } from './wheel.js';

// While a wheel rolls it turns about the point where it touches the ground. If that point is
// straight below the axle, the axle moves level, by the radius there times the angle turned.
// So the road lies one radius below the axle's line, and x grows by the radius times the turn.
export function roadFor(wheel) {
  const x = new Float64Array(N + 1);
  for (let i = 0; i < N; i += 1) x[i + 1] = x[i] + (STEP * (wheel[i] + wheel[wrap(i + 1)])) / 2;
  return { x, depth: wheel, length: x[N] };
}

// How far the wheel has turned when its axle has come a distance along.
export function turnAt(road, distance) {
  const turns = Math.floor(distance / road.length);
  const rest = distance - turns * road.length;
  let low = 0;
  let high = N;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (road.x[middle] <= rest) low = middle;
    else high = middle;
  }
  const part = (rest - road.x[low]) / (road.x[high] - road.x[low]);
  return turns * TURN + (low + part) * STEP;
}

export const depthAt = (road, distance) => radiusAt(road.depth, turnAt(road, distance));

// The axle's height over flat ground at each angle: the lowest point of the rim decides it.
export function heights(wheel) {
  const cos = Float64Array.from({ length: N / 2 + 1 }, (_, i) => Math.cos((i - N / 4) * STEP));
  return wheel.map((_, i) => {
    let most = 0;
    for (let k = 0; k < cos.length; k += 1) most = Math.max(most, wheel[wrap(i + k - N / 4)] * cos[k]);
    return most;
  });
}

// On flat ground the axle still moves on by its height times the turn, so the same sum gives
// the distance; `depth` is then the axle's height, which changes as the wheel goes round.
export const flatFor = (wheel) => roadFor(heights(wheel));
