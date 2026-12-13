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

// Every resting position, as roll angles in (-pi, pi], ordered by angle.
export function equilibria(shape, G, samples = 2048) {
  const { h, dh, ddh } = heights(shape, G);
  let peak = 0;
  const vals = [];
  for (let i = 0; i <= samples; i++) {
    const v = dh((i / samples) * TAU);
    vals.push(v);
    peak = Math.max(peak, Math.abs(v));
  }
  if (peak < NEUTRAL) return { neutral: true, rests: [] };
  const rests = [];
  for (let i = 0; i < samples; i++) {
    const a = vals[i];
    const b = vals[i + 1];
    if (a === 0 || a * b < 0) {
      let lo = (i / samples) * TAU;
      let hi = ((i + 1) / samples) * TAU;
      let flo = a;
      if (a !== 0) {
        for (let k = 0; k < 60; k++) {
          const mid = (lo + hi) / 2;
          const fm = dh(mid);
          if (fm * flo <= 0) hi = mid;
          else {
            lo = mid;
            flo = fm;
          }
        }
      }
      const phi = a === 0 ? lo : (lo + hi) / 2;
      const curve = ddh(phi);
      rests.push({ phi: wrap(phi), theta: thetaOf(phi), height: h(phi), stable: curve > 0, stiffness: curve });
    }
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
