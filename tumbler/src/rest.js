// Resting on a flat floor.
//
// Roll the toy over by an angle theta (counterclockwise, 0 = upright as
// drawn) and it touches the floor at the point of its outline whose outward
// normal points straight down. In the toy's own frame that normal points
// along phi = -pi/2 - theta. The centre of mass G then stands at height
//   h(phi) = p(phi) - G . n(phi)
// above the floor, the distance from G to the tangent line. The toy can rest
// wherever h has a level spot, which is where the contact point lies
// straight below G; it rests stably at the bottoms of h and balances
// unstably at the tops. The sideways offset of G from the contact point is
// h'(phi), and h + h'' is the outline's radius of curvature there.

const TAU = 2 * Math.PI;

export const wrap = (a) => {
  const r = (((a + Math.PI) % TAU) + TAU) % TAU - Math.PI;
  return r === -Math.PI ? Math.PI : r;
};
export const phiOf = (theta) => wrap(-Math.PI / 2 - theta);
export const thetaOf = (phi) => wrap(-Math.PI / 2 - phi);

export function heights(shape, G) {
  return {
    h: (phi) => shape.p(phi) - G.x * Math.cos(phi) - G.y * Math.sin(phi),
    dh: (phi) => shape.dp(phi) + G.x * Math.sin(phi) - G.y * Math.cos(phi),
    ddh: (phi) => shape.ddp(phi) + G.x * Math.cos(phi) + G.y * Math.sin(phi),
  };
}

// The scale of h' below which the toy counts as balanced everywhere: a disc
// weighted at its centre.
const NEUTRAL = 1e-9;
// Below this share of the largest |h'|, h'' counts as zero at a rest.
const FLAT = 1e-13;
const PROBE = 0.02;
// Zeros of h' closer than this, in radians, are one rest.
const SAME = 1e-7;

function bisect(f, lo, hi, flo) {
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm === 0) return mid;
    if (fm * flo < 0) hi = mid;
    else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

// Every resting position, as roll angles in (-pi, pi], ordered by angle.
//
// The level spots are the zeros of h'. The turn is sampled half a step off
// whole fractions, so the zeros a symmetric shape has at 0, 90 and 180
// degrees do not land on samples. A stretch is split in two, again and
// again, while h' could still cross zero inside it by the slope at its ends
// or h'' changes sign in it: near the evolute two rests and a balance point
// crowd within a thousandth of a radian, closer than the samples.
const DEPTH = 18;

export function equilibria(shape, G, samples = 2048) {
  const { h, dh, ddh } = heights(shape, G);
  const grid = [];
  for (let i = 0; i <= samples; i++) grid.push(((i + 0.5) / samples) * TAU);
  let peak = 0;
  const vals = grid.map((phi) => dh(phi));
  for (const v of vals) peak = Math.max(peak, Math.abs(v));
  if (peak < NEUTRAL) return { neutral: true, rests: [] };

  const roots = [];
  const scan = (lo, hi, flo, fhi, clo, chi, depth) => {
    const w = hi - lo;
    if (flo === 0) {
      // A zero exactly at the start: keep it, then look on just past it for
      // another in the same stretch.
      roots.push(lo);
      lo += w * 1e-9;
      flo = dh(lo);
      clo = ddh(lo);
      if (flo === 0) return;
    }
    const crowded = clo * chi < 0 || Math.abs(flo) < w * Math.abs(clo) || Math.abs(fhi) < w * Math.abs(chi);
    if (crowded && depth < DEPTH) {
      const mid = (lo + hi) / 2;
      const fm = dh(mid);
      const cm = ddh(mid);
      scan(lo, mid, flo, fm, clo, cm, depth + 1);
      scan(mid, hi, fm, fhi, cm, chi, depth + 1);
    } else if (flo * fhi < 0) {
      roots.push(bisect(dh, lo, hi, flo));
    }
  };
  let c0 = ddh(grid[0]);
  for (let i = 0; i < samples; i++) {
    const c1 = ddh(grid[i + 1]);
    scan(grid[i], grid[i + 1], vals[i], vals[i + 1], c0, c1, 0);
    c0 = c1;
  }

  // Rounding can put the same zero on both sides of a sample or of 2 pi; keep one.
  const turn = roots.map((phi) => ((phi % TAU) + TAU) % TAU).sort((a, b) => a - b);
  const distinct = turn.filter((phi, i) => i === 0 || phi - turn[i - 1] > SAME);
  if (distinct.length > 1 && distinct[0] + TAU - distinct[distinct.length - 1] <= SAME) distinct.pop();

  const rests = [];
  for (const phi of distinct) {
    const curve = ddh(phi);
    let stable = curve > 0;
    if (Math.abs(curve) < FLAT * peak) {
      // G sits at the centre of curvature: h is flat to second order, so
      // compare the heights on either side instead.
      const here = h(phi);
      const left = h(phi - PROBE) - here;
      const right = h(phi + PROBE) - here;
      if (left * right < 0) continue; // a level step, not a rest
      stable = left + right > 0;
    }
    rests.push({ phi: wrap(phi), theta: thetaOf(phi), height: h(phi), stable, stiffness: curve });
  }
  rests.sort((x, y) => x.theta - y.theta);
  return { neutral: false, rests };
}

// Height of G over a full turn, for plotting: theta from -pi to pi.
export function profile(shape, G, count = 721) {
  const { h } = heights(shape, G);
  const out = [];
  for (let i = 0; i < count; i++) {
    const theta = -Math.PI + (i / (count - 1)) * TAU;
    out.push({ theta, height: h(phiOf(theta)) });
  }
  return out;
}

// Which way gravity turns the toy when it is held at theta and let go:
// +1 counterclockwise, -1 clockwise, 0 balanced.
export function torqueSign(shape, G, theta) {
  // dh/dtheta = -h'(phi); gravity turns the toy downhill in h.
  const slope = -heights(shape, G).dh(phiOf(theta));
  if (Math.abs(slope) < 1e-12) return 0;
  return slope > 0 ? -1 : 1;
}

// The stable rest the toy creeps into if let go at theta and moved slowly,
// without overshooting: follow h downhill.
export function settleFrom(shape, G, theta, eq = equilibria(shape, G)) {
  if (eq.neutral) return null;
  const dir = torqueSign(shape, G, theta);
  const stable = eq.rests.filter((r) => r.stable);
  if (stable.length === 0) return null;
  if (dir === 0) {
    const here = eq.rests.reduce((a, b) => (Math.abs(wrap(b.theta - theta)) < Math.abs(wrap(a.theta - theta)) ? b : a));
    if (here.stable) return here;
  }
  const step = dir === 0 ? 1 : dir;
  // The first rest met going that way is a stable one: h falls until it gets there.
  let best = null;
  let bestGap = Infinity;
  for (const r of stable) {
    const gap = (((r.theta - theta) * step) % TAU + TAU) % TAU;
    if (gap < bestGap) {
      bestGap = gap;
      best = r;
    }
  }
  return best;
}

// How to draw the toy resting on its contact point at roll angle theta: a
// map from the toy's frame to the floor's frame, with the contact point at
// the origin and the floor along y = 0.
export function pose(shape, theta) {
  const phi = phiOf(theta);
  const p = shape.p(phi);
  const dp = shape.dp(phi);
  const c = { x: p * Math.cos(phi) - dp * Math.sin(phi), y: p * Math.sin(phi) + dp * Math.cos(phi) };
  const ca = Math.cos(theta);
  const sa = Math.sin(theta);
  return {
    theta,
    contact: c,
    toFloor(q) {
      const x = q.x - c.x;
      const y = q.y - c.y;
      return { x: ca * x - sa * y, y: sa * x + ca * y };
    },
    toBody(q) {
      const x = ca * q.x + sa * q.y;
      const y = -sa * q.x + ca * q.y;
      return { x: x + c.x, y: y + c.y };
    },
  };
}
