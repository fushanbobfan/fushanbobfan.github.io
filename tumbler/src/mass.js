// Where the toy's weight sits and how hard it is to turn.
//
// The toy is a uniform body, either solid (a flat plate filling the outline)
// or a shell (a thin wall along the outline), plus an optional ballast: a
// small heavy weight fixed somewhere inside. Its total mass is 1, so the
// ballast share is also the ballast's mass. Moments of inertia are per unit
// mass, in m^2.

import { outline } from './shapes.js';

// Area, centroid and second moment about the centroid of a polygon.
function plate(pts) {
  let A = 0;
  let cx = 0;
  let cy = 0;
  let Ixx = 0;
  let Iyy = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const cross = a.x * b.y - b.x * a.y;
    A += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
    Iyy += (a.x * a.x + a.x * b.x + b.x * b.x) * cross;
    Ixx += (a.y * a.y + a.y * b.y + b.y * b.y) * cross;
  }
  A /= 2;
  cx /= 6 * A;
  cy /= 6 * A;
  // Polar moment about the origin per unit mass, then moved to the centroid.
  const J0 = (Ixx + Iyy) / 12 / A;
  return { centre: { x: cx, y: cy }, k2: J0 - (cx * cx + cy * cy) };
}

// Length, centroid and second moment about the centroid of a closed wire.
function wire(pts) {
  let L = 0;
  let cx = 0;
  let cy = 0;
  let J0 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    L += len;
    cx += mx * len;
    cy += my * len;
    J0 += len * (mx * mx + my * my + (len * len) / 12);
  }
  cx /= L;
  cy /= L;
  return { centre: { x: cx, y: cy }, k2: J0 / L - (cx * cx + cy * cy) };
}

export function bodyOf(shape, kind = 'solid', count = 1440) {
  const pts = outline(shape, count);
  return kind === 'shell' ? wire(pts) : plate(pts);
}

// Centre of mass G and radius of gyration squared about G of body plus ballast.
export function massOf(body, ballast, share) {
  const f = Math.min(Math.max(share, 0), 1);
  const c = body.centre;
  const G = { x: (1 - f) * c.x + f * ballast.x, y: (1 - f) * c.y + f * ballast.y };
  const d2 = (q) => (q.x - G.x) ** 2 + (q.y - G.y) ** 2;
  return { G, k2: (1 - f) * (body.k2 + d2(c)) + f * d2(ballast) };
}
