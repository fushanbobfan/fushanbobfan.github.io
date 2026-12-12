// The main cable of a suspension bridge. The cable weighs w_c per metre of
// its own length and carries a deck weighing w_d per metre of span, hung
// from it by vertical hangers. With the towers level, the cable hangs
// symmetrically about x = 0 with its lowest point at depth `sag`, and its
// horizontal pull H is the same everywhere, so
//   H y'' = w_c sqrt(1 + y'^2) + w_d.
// With no deck this is the catenary; with a weightless cable, the parabola.
//
// Loads are given as the deck's share q of all the weight, from 0 (a bare
// chain) to 1 (all deck). Weights are per unit of total weight, so H and
// pulls come out as multiples of the whole bridge's weight.

const STEPS = 400;

// Integrate from the lowest point (x = 0, y = -sag, slope 0) to the tower at
// x = span / 2 with the classic fourth-order Runge-Kutta method, for loads
// a = w_c / H and b = w_d / H. Returns samples of (x, y, slope, arc length).
function integrate(span, sag, a, b, steps = STEPS) {
  const h = span / 2 / steps;
  const f = (p) => a * Math.sqrt(1 + p * p) + b;
  let y = -sag;
  let p = 0;
  let s = 0;
  const out = [{ x: 0, y, p, s }];
  for (let i = 0; i < steps; i++) {
    const g = (pp) => Math.sqrt(1 + pp * pp);
    const k1y = p;
    const k1p = f(p);
    const k1s = g(p);
    const k2y = p + (h / 2) * k1p;
    const k2p = f(p + (h / 2) * k1p);
    const k2s = g(p + (h / 2) * k1p);
    const k3y = p + (h / 2) * k2p;
    const k3p = f(p + (h / 2) * k2p);
    const k3s = g(p + (h / 2) * k2p);
    const k4y = p + h * k3p;
    const k4p = f(p + h * k3p);
    const k4s = g(p + h * k3p);
    y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    p += (h / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);
    s += (h / 6) * (k1s + 2 * k2s + 2 * k3s + k4s);
    out.push({ x: (i + 1) * h, y, p, s });
  }
  return out;
}

// The cable for towers `span` apart, a lowest point `sag` below their tops
// and a deck carrying share q of the weight.
export function cable(span, sag, q) {
  if (!(q >= 0 && q <= 1)) throw new Error('the deck share must lie between 0 and 1');
  // Loads per unit H, as a ratio: r = w_d / w_c. For a given shape the
  // cable's length L fixes q = w_d span / (w_d span + w_c L); iterate,
  // since the shape in turn depends on r.
  const solveShape = (wc, wd) => {
    // Find H so the cable reaches the towers' tops: y(span / 2) = 0.
    // y at the tower falls as H grows, so bisect on log H.
    let lo = 1e-9;
    let hi = 1e9;
    for (let i = 0; i < 200; i++) {
      const H = Math.sqrt(lo * hi);
      const end = integrate(span, sag, wc / H, wd / H, 60).at(-1);
      if (!Number.isFinite(end.y) || end.y > 0) lo = H;
      else hi = H;
    }
    const H = Math.sqrt(lo * hi);
    return { H, half: integrate(span, sag, wc / H, wd / H) };
  };
  let wc;
  let wd;
  let shape;
  if (q === 1) {
    wc = 0;
    wd = 1 / span;
    shape = solveShape(wc, wd);
  } else {
    // Start from the parabola's length and refine.
    let L = span * (1 + (8 / 3) * (sag / span) ** 2);
    for (let k = 0; k < 30; k++) {
      // Total weight 1: w_c L + w_d span = 1, w_d span = q.
      wd = q / span;
      wc = (1 - q) / L;
      shape = solveShape(wc, wd);
      const L2 = 2 * shape.half.at(-1).s;
      if (Math.abs(L2 - L) < 1e-12 * span) {
        L = L2;
        break;
      }
      L = L2;
    }
  }
  const { H, half } = shape;
  const tip = half.at(-1);
  const length = 2 * tip.s;
  const y = (x) => {
    const ax = Math.min(Math.abs(x), span / 2);
    const i = Math.min(Math.floor((ax / (span / 2)) * STEPS), STEPS - 1);
    const a = half[i];
    const b = half[i + 1];
    const t = (ax - a.x) / (b.x - a.x);
    // Cubic Hermite between samples, using the slopes.
    const h = b.x - a.x;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a.y + (t3 - 2 * t2 + t) * h * a.p + (-2 * t3 + 3 * t2) * b.y + (t3 - t2) * h * b.p;
  };
  const towerPull = H * Math.sqrt(1 + tip.p * tip.p);
  return {
    span,
    sag,
    q,
    wc,
    wd,
    H,
    length,
    y,
    towerPull,
    towerAngle: (Math.atan(tip.p) * 180) / Math.PI,
    // Up-pull of both towers together: equals the whole weight.
    lift: 2 * H * tip.p,
  };
}

// The pure shapes through the same towers and lowest point, for comparison.
export function catenaryThrough(span, sag) {
  // y = a (cosh(x / a) - 1) - sag with a (cosh(span / 2a) - 1) = sag.
  const h = span / 2;
  let lo = h / 700;
  let hi = 1e6 * span;
  for (let i = 0; i < 200; i++) {
    const a = Math.sqrt(lo * hi);
    if (a * (Math.cosh(h / a) - 1) > sag) lo = a;
    else hi = a;
  }
  const a = Math.sqrt(lo * hi);
  return (x) => a * (Math.cosh(x / a) - 1) - sag;
}

export function parabolaThrough(span, sag) {
  return (x) => sag * ((4 * x * x) / (span * span) - 1);
}

// Largest vertical gap between the cable and a curve over the span.
export function gapTo(c, f, samples = 200) {
  let worst = 0;
  for (let i = 0; i <= samples; i++) {
    const x = -c.span / 2 + (c.span * i) / samples;
    worst = Math.max(worst, Math.abs(c.y(x) - f(x)));
  }
  return worst;
}
