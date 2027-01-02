// Cutting teeth with a straight-toothed rack. The rack slides past a round blank that turns with it, as
// if its middle line rolled on the blank, and takes away whatever is in its way.
//
// The blank's centre is (0, 0), the rack is above it, y up. Angles count from straight up, clockwise.
// At `roll` the blank has turned clockwise by that angle and the rack has moved right by as much.
import { MODULE, SLOPE } from './gear.js';

export const PITCH = Math.PI * MODULE;
const TIP = 1 * MODULE;
const DEEP = 1.25 * MODULE;
const CORNER = PITCH / 4 + DEEP * Math.tan(SLOPE);
const involute = (angle) => Math.tan(angle) - angle;

export function blank(teeth) {
  const pitch = (teeth * MODULE) / 2;
  return { teeth, pitch, base: pitch * Math.cos(SLOPE), tip: pitch + TIP, root: pitch - DEEP, step: (2 * Math.PI) / teeth };
}

// The lower edge of the rack around x, from one groove to the next, as it stands at `roll`.
export function rack({ pitch }, roll, from, to) {
  const shift = pitch * roll;
  const first = Math.floor((from - shift) / PITCH);
  const last = Math.ceil((to - shift) / PITCH);
  const top = PITCH / 4 - TIP * Math.tan(SLOPE);
  const points = [];
  for (let n = first; n <= last; n += 1) {
    const x = shift + n * PITCH;
    points.push([x - CORNER, pitch - DEEP], [x - top, pitch + TIP], [x + top, pitch + TIP], [x + CORNER, pitch - DEEP]);
  }
  return points;
}

// Half the angle that is left of a tooth at distance r, and what cut it there: the straight side of the
// rack or the corner at the end of its teeth.
export function left({ pitch, base, root }, r) {
  const found = [];
  if (r >= base) {
    // The side touches the curve it cuts on a line that leans by SLOPE, at most as deep as the rack goes.
    const below = pitch * Math.sin(SLOPE) - Math.sqrt(r * r - base * base);
    if (below * Math.sin(SLOPE) <= DEEP) {
      found.push({ half: PITCH / 4 / pitch + involute(SLOPE) - involute(Math.acos(base / r)), by: 'side' });
    }
  }
  const reach = Math.acos(Math.min(1, root / r));
  for (const seen of [-reach, reach]) {
    found.push({ half: seen - (r * Math.sin(seen) - CORNER) / pitch, by: 'corner' });
  }
  return found.reduce((a, b) => (b.half < a.half ? b : a));
}

// The narrowest place of a tooth below its middle, as a share of its width in the middle.
export function neck(wheel) {
  const wide = (r) => r * Math.sin(left(wheel, r).half);
  let least = wide(wheel.pitch);
  for (let n = 0; n <= 400; n += 1) least = Math.min(least, wide(wheel.root + ((wheel.pitch - wheel.root) * n) / 400));
  return least / wide(wheel.pitch);
}

// How much of the curve the corners of the rack carve away after its sides have made it, in millimetres
// outwards. The sides make it from the base circle, or from as deep as they reach.
export function carved(wheel) {
  const { pitch, base } = wheel;
  const along = Math.max(0, pitch * Math.sin(SLOPE) - DEEP / Math.sin(SLOPE));
  const start = Math.hypot(base, along);
  let [low, high] = [start, pitch];
  for (let n = 0; n < 50; n += 1) {
    const mid = (low + high) / 2;
    if (left(wheel, mid).by === 'side') high = mid;
    else low = mid;
  }
  return high - start;
}
