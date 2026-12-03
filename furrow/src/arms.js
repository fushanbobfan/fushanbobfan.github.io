import { ridgeProfile } from './ridge.js';
import { G, viewLength } from './wave.js';

// The Froude numbers at which the angle of the bright arms is charted.
export const ARM_FROUDES = Array.from({ length: 26 }, (_, i) => Math.round((0.5 + 0.1 * i) * 10) / 10);

// The angle of the brightest arms, in degrees, at Froude number Fr, measured
// as on the page's picture. The wake depends on length and speed only through
// the Froude number, so a 1 m hull stands for every length.
export function armAngle(Fr, cols = 480) {
  const L = 1;
  const U = Fr * Math.sqrt(G * L);
  return ridgeProfile(U, L, { cols, pixel: viewLength(U, L, cols) / cols }).peak;
}

// The constant a in angle = a / Fr that fits the points at or above `from`
// best in the least-squares sense.
export function inverseFit(points, from = 1.5) {
  let num = 0;
  let den = 0;
  for (const { froude, angle } of points) {
    if (froude < from) continue;
    num += angle / froude;
    den += 1 / (froude * froude);
  }
  return den > 0 ? num / den : NaN;
}

// The largest drop in angle between neighbouring charted speeds: where the
// inner ridge overtakes the one at the edge of the wedge.
export function biggestDrop(points) {
  let best = null;
  for (let i = 1; i < points.length; i += 1) {
    const drop = points[i - 1].angle - points[i].angle;
    if (!best || drop > best.drop) best = { from: points[i - 1].froude, to: points[i].froude, drop };
  }
  return best;
}
