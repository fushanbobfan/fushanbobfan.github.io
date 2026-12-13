// Smooth convex outlines described by their support function.
//
// For each direction phi, p(phi) is the distance from the outline's own
// centre O to the tangent line whose outward normal points along
// n(phi) = (cos phi, sin phi). The point of the outline that touches that
// line is p n + p' t, with t = (-sin phi, cos phi), and the outline's radius
// of curvature there is p + p''. A support function describes a smooth,
// strictly convex outline exactly when p + p'' stays positive.
//
// Lengths are in metres; the outlines are about the size of a toy.

const TAU = 2 * Math.PI;

function fourier(a0, terms) {
  return {
    p(phi) {
      let s = a0;
      for (const [k, a, b] of terms) s += a * Math.cos(k * phi) + b * Math.sin(k * phi);
      return s;
    },
    dp(phi) {
      let s = 0;
      for (const [k, a, b] of terms) s += k * (-a * Math.sin(k * phi) + b * Math.cos(k * phi));
      return s;
    },
    ddp(phi) {
      let s = 0;
      for (const [k, a, b] of terms) s -= k * k * (a * Math.cos(k * phi) + b * Math.sin(k * phi));
      return s;
    },
  };
}

function ellipse(a, b) {
  const d = b * b - a * a;
  const p = (phi) => Math.sqrt(a * a * Math.cos(phi) ** 2 + b * b * Math.sin(phi) ** 2);
  const dp = (phi) => (d * Math.sin(phi) * Math.cos(phi)) / p(phi);
  const ddp = (phi) => (d * Math.cos(2 * phi) - dp(phi) ** 2) / p(phi);
  return { p, dp, ddp };
}

const R = 0.06;

export const SHAPES = {
  disc: { label: 'disc', ...fourier(R, []) },
  egg: { label: 'egg', ...fourier(R, [[2, -0.1 * R, 0], [3, 0, -0.045 * R]]) },
  ellipse: { label: 'ellipse', ...ellipse(1.3 * R, 0.8 * R) },
  triangle: { label: 'rounded triangle', ...fourier(R, [[3, 0, 0.08 * R]]) },
  pebble: { label: 'pebble', ...fourier(R, [[2, 0.14 * R, 0.05 * R], [3, 0.03 * R, -0.04 * R], [4, -0.012 * R, 0.01 * R]]) },
};

export const normal = (phi) => ({ x: Math.cos(phi), y: Math.sin(phi) });
export const tangent = (phi) => ({ x: -Math.sin(phi), y: Math.cos(phi) });

// The point of the outline whose outward normal points along phi.
export function contact(shape, phi) {
  const p = shape.p(phi);
  const dp = shape.dp(phi);
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return { x: p * c - dp * s, y: p * s + dp * c };
}

export const curvatureRadius = (shape, phi) => shape.p(phi) + shape.ddp(phi);

export function outline(shape, count = 720) {
  const pts = [];
  for (let i = 0; i < count; i++) pts.push(contact(shape, (i / count) * TAU));
  return pts;
}

// Smallest radius of curvature around the outline: positive for a smooth,
// strictly convex shape.
export function minCurvatureRadius(shape, count = 2048) {
  let m = Infinity;
  for (let i = 0; i < count; i++) m = Math.min(m, curvatureRadius(shape, (i / count) * TAU));
  return m;
}

// Whether a point lies inside the outline, at least `margin` from its edge.
export function inside(shape, q, margin = 0, count = 360) {
  for (let i = 0; i < count; i++) {
    const phi = (i / count) * TAU;
    if (q.x * Math.cos(phi) + q.y * Math.sin(phi) > shape.p(phi) - margin) return false;
  }
  return true;
}

// Pull a point toward the centre until it lies inside the outline.
export function clampInside(shape, q, margin = 0.004) {
  if (inside(shape, q, margin)) return { x: q.x, y: q.y };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (inside(shape, { x: q.x * mid, y: q.y * mid }, margin)) lo = mid;
    else hi = mid;
  }
  return { x: q.x * lo, y: q.y * lo };
}
