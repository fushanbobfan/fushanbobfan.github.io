// The curve a uniform chain takes between two supports, and the parabola
// with the same ends and the same length to compare it with.
//
// Coordinates are metres with y pointing up. A catenary is
//   y = a cosh((x - x0) / a) + c,
// where a is the horizontal pull divided by the chain's weight per metre.

const MAX_U = 700; // sinh overflows past about 710

// Solve sinh(u) / u = r for u >= 0 (r >= 1) by bisection.
function solveSinhRatio(r) {
  if (r <= 1) return 0;
  let lo = 0;
  let hi = 1;
  while (hi < MAX_U && Math.sinh(hi) / hi < r) hi *= 2;
  hi = Math.min(hi, MAX_U);
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sinh(mid) / mid < r) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// The catenary of length L hanging from supports A and B (A to the left).
// Returns null when the chain is too short to reach.
export function catenary(A, B, L) {
  const [P, Q] = A.x <= B.x ? [A, B] : [B, A];
  const h = Q.x - P.x;
  const v = Q.y - P.y;
  if (!(L > distance(P, Q)) || h <= 0) return null;
  const s = Math.sqrt(L * L - v * v);
  const u = solveSinhRatio(s / h);
  const a = h / (2 * u);
  const x0 = (P.x + Q.x) / 2 - a * Math.asinh(v / s);
  const c = P.y - a * Math.cosh((P.x - x0) / a);
  const y = (x) => a * Math.cosh((x - x0) / a) + c;
  const slope = (x) => Math.sinh((x - x0) / a);
  // Arc length from the left support to x.
  const arc = (x) => a * (Math.sinh((x - x0) / a) - Math.sinh((P.x - x0) / a));
  const vertexInside = x0 > P.x && x0 < Q.x;
  const lowest = vertexInside ? { x: x0, y: a + c } : P.y <= Q.y ? { x: P.x, y: P.y } : { x: Q.x, y: Q.y };
  return { a, x0, c, left: P, right: Q, length: L, y, slope, arc, lowest, vertexInside };
}

// Tension along the chain as a share of the chain's whole weight.
// The horizontal pull is the same everywhere; the pull along the chain at x
// is the horizontal pull times sqrt(1 + slope^2), i.e. proportional to y - c.
export function tensions(cat) {
  const horizontal = cat.a / cat.length;
  const at = (x) => horizontal * Math.cosh((x - cat.x0) / cat.a);
  return {
    horizontal,
    at,
    left: at(cat.left.x),
    right: at(cat.right.x),
    lowest: cat.vertexInside ? horizontal : Math.min(at(cat.left.x), at(cat.right.x)),
  };
}

// Angle of the chain below the horizontal where it leaves each support, in degrees.
export function supportAngles(cat) {
  const deg = 180 / Math.PI;
  return {
    left: -Math.atan(cat.slope(cat.left.x)) * deg,
    right: Math.atan(cat.slope(cat.right.x)) * deg,
  };
}

// Length of y = chord + k (x - xa)(x - xb) between the supports.
function parabolaLength(P, Q, k) {
  const h = Q.x - P.x;
  const m = (Q.y - P.y) / h;
  if (k === 0) return Math.hypot(h, Q.y - P.y);
  const F = (s) => (s * Math.sqrt(1 + s * s) + Math.asinh(s)) / 2;
  const s0 = m - k * h;
  const s1 = m + k * h;
  return (F(s1) - F(s0)) / (2 * k);
}

// The parabola through the same supports with the same length.
export function parabola(A, B, L) {
  const [P, Q] = A.x <= B.x ? [A, B] : [B, A];
  const h = Q.x - P.x;
  if (!(L > distance(P, Q)) || h <= 0) return null;
  let lo = 0;
  let hi = 1 / h;
  while (parabolaLength(P, Q, hi) < L) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (parabolaLength(P, Q, mid) < L) lo = mid;
    else hi = mid;
  }
  const k = (lo + hi) / 2;
  const m = (Q.y - P.y) / h;
  const y = (x) => P.y + m * (x - P.x) + k * (x - P.x) * (x - Q.x);
  const xv = (P.x + Q.x) / 2 - m / (2 * k);
  const vertexInside = xv > P.x && xv < Q.x;
  const lowest = vertexInside ? { x: xv, y: y(xv) } : P.y <= Q.y ? { x: P.x, y: P.y } : { x: Q.x, y: Q.y };
  return { k, left: P, right: Q, length: L, y, lowest, vertexInside };
}

// Largest vertical gap between two curves over the span, sampled finely.
export function largestGap(f, g, x1, x2, samples = 400) {
  let best = { gap: 0, x: x1 };
  for (let i = 0; i <= samples; i++) {
    const x = x1 + ((x2 - x1) * i) / samples;
    const d = Math.abs(f(x) - g(x));
    if (d > best.gap) best = { gap: d, x };
  }
  return best;
}

// Depth of the lowest point below the lower support.
export function sag(curve) {
  return Math.min(curve.left.y, curve.right.y) - curve.lowest.y;
}
