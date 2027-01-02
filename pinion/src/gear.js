// A toothed wheel. Lengths are in millimetres, angles in radians.
//
// A tooth is as good as its half width: the angle between its middle and its side, seen from the
// centre of the wheel, at every distance from that centre.

export const MODULE = 10;
export const SLOPE = (25 * Math.PI) / 180;
const TIP = 1;
const ROOT = 1.25;
// How much of half a pitch a tooth fills. Straight teeth need more room, or their backs would jam.
const FILLS = { curved: 0.98, wedge: 0.79, peg: 0.73 };

const involute = (angle) => Math.tan(angle) - angle;

export function gear(teeth, shape) {
  const pitch = (teeth * MODULE) / 2;
  const base = pitch * Math.cos(SLOPE);
  const thick = (FILLS[shape] * MODULE * Math.PI) / 4;
  const point = (pitch * Math.sin(SLOPE + thick / pitch)) / Math.sin(SLOPE);
  const half = {
    curved: (r) => thick / pitch + involute(SLOPE) - (r > base ? involute(Math.acos(base / r)) : 0),
    // The straight side crosses the middle of the tooth at `point`, leaning by SLOPE.
    wedge: (r) => Math.asin((point * Math.sin(SLOPE)) / r) - SLOPE,
    peg: (r) => Math.asin(thick / r),
  }[shape];
  return { teeth, shape, pitch, base, thick, half, tip: pitch + TIP * MODULE, root: pitch - ROOT * MODULE, step: (2 * Math.PI) / teeth };
}

// The outline of one tooth from its foot up one side and down the other, as [distance, angle from its middle].
// The feet of neighbours may meet above the root; they stop where they do.
export function outline(wheel, points = 12) {
  const side = Array.from({ length: points + 1 }, (_, i) => {
    const r = wheel.root + ((wheel.tip - wheel.root) * i) / points;
    return [r, Math.min(wheel.half(r), wheel.step / 2)];
  });
  return [...side.map(([r, a]) => [r, -a]), ...side.reverse()];
}
