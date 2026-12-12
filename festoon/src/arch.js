// Masonry arches under their own weight. An arch is a ring of stone of
// uniform thickness around a centre line, cut into blocks by joints square
// to that line. Stone takes compression but no tension, so the arch stands
// if some line of thrust, the path the compressive force takes through the
// blocks, stays inside every joint. A hanging chain turned upside down is
// such a line for a thin arch that follows it.
//
// Coordinates are metres, y up, the springings at (-span/2, 0) and
// (span/2, 0), the crown on x = 0.

// Centre lines: each returns a function of u in [0, 1] running from the left
// springing over the crown to the right springing.
export const SHAPES = {
  catenary(span, rise) {
    // y = rise - a (cosh(x / a) - 1), zero at x = +/- span / 2; the
    // left side grows with a falling, so bisect on log a.
    const h = span / 2;
    const f = (a) => a * (Math.cosh(h / a) - 1) - rise;
    let lo = h / 700;
    let hi = 1e6 * span;
    for (let i = 0; i < 200; i++) {
      const mid = Math.sqrt(lo * hi);
      if (f(mid) > 0) lo = mid;
      else hi = mid;
    }
    const a = Math.sqrt(lo * hi);
    return (u) => {
      const x = -h + span * u;
      return { x, y: rise - a * (Math.cosh(x / a) - 1) };
    };
  },
  parabola(span, rise) {
    return (u) => {
      const x = -span / 2 + span * u;
      return { x, y: rise * (1 - (2 * x / span) ** 2) };
    };
  },
  semicircle(span) {
    const r = span / 2;
    return (u) => {
      const t = Math.PI * (1 - u);
      return { x: r * Math.cos(t), y: r * Math.sin(t) };
    };
  },
  // The equilateral pointed arch: two arcs whose radius is the span, each
  // centred on the opposite springing, meeting at the crown at a height of
  // span * sqrt(3) / 2.
  pointed(span) {
    const r = span;
    const curve = (u) => {
      if (u <= 0.5) {
        const ang = Math.PI - (Math.PI / 3) * (u / 0.5);
        return { x: span / 2 + r * Math.cos(ang), y: r * Math.sin(ang) };
      }
      const ang = Math.PI / 3 - (Math.PI / 3) * ((u - 0.5) / 0.5);
      return { x: -span / 2 + r * Math.cos(ang), y: r * Math.sin(ang) };
    };
    // The faces of a ring of thickness t are arcs of radius r -/+ t/2 about
    // the same centres; at the sharp crown each pair meets on x = 0.
    curve.crownFaces = (t) => ({
      inner: { x: 0, y: Math.sqrt((r - t / 2) ** 2 - (span / 2) ** 2) },
      outer: { x: 0, y: Math.sqrt((r + t / 2) ** 2 - (span / 2) ** 2) },
    });
    return curve;
  },
};

// The rise each shape has for a given span, when it does not take one.
export function fixedRise(shape, span) {
  if (shape === 'semicircle') return span / 2;
  if (shape === 'pointed') return (span * Math.sqrt(3)) / 2;
  return null;
}

// Build the ring: `blocks` (even) blocks of equal length along the centre
// line, with joints `thickness` long square to it. The crown joint is
// vertical; at a sharp crown it runs between the points where the faces
// meet, given by the shape.
export function buildArch(curve, thickness, blocks, samples = 6000) {
  if (blocks % 2) throw new Error('an arch needs an even number of blocks');
  const pts = [];
  for (let i = 0; i <= samples; i++) pts.push(curve(i / samples));
  const cum = [0];
  for (let i = 1; i <= samples; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = cum[samples];
  const at = (s) => {
    let lo = 0;
    let hi = samples;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const f = (s - cum[lo]) / Math.max(cum[hi] - cum[lo], 1e-15);
    const p = { x: pts[lo].x + f * (pts[hi].x - pts[lo].x), y: pts[lo].y + f * (pts[hi].y - pts[lo].y) };
    const tx = pts[hi].x - pts[lo].x;
    const ty = pts[hi].y - pts[lo].y;
    const n = Math.hypot(tx, ty);
    // Outwards, away from the opening: to the left of the direction of travel.
    return { p, nx: -ty / n, ny: tx / n };
  };
  const joints = [];
  for (let j = 0; j <= blocks; j++) {
    let { p, nx, ny } = at((total * j) / blocks);
    if (j === blocks / 2) {
      if (curve.crownFaces) {
        const { inner, outer } = curve.crownFaces(thickness);
        joints.push({ centre: { x: 0, y: (inner.y + outer.y) / 2 }, inner, outer });
        continue;
      }
      p = { x: 0, y: p.y };
      nx = 0;
      ny = 1;
    }
    joints.push({
      centre: p,
      inner: { x: p.x - (nx * thickness) / 2, y: p.y - (ny * thickness) / 2 },
      outer: { x: p.x + (nx * thickness) / 2, y: p.y + (ny * thickness) / 2 },
    });
  }
  const parts = [];
  for (let j = 0; j < blocks; j++) {
    const poly = [joints[j].inner, joints[j + 1].inner, joints[j + 1].outer, joints[j].outer];
    parts.push({ poly, ...polygonAreaCentroid(poly) });
  }
  // Near a sharp crown a ring that is thick for its blocks has joints that
  // reach across the axis into the other half; such a ring cannot be cut
  // into these blocks at all.
  const crown = blocks / 2;
  const valid = joints.every((jt, j) => {
    if (j < crown) return jt.inner.x <= 1e-9 && jt.outer.x <= 1e-9;
    if (j > crown) return jt.inner.x >= -1e-9 && jt.outer.x >= -1e-9;
    return true;
  });
  return { joints, blocks: parts, length: total, thickness, valid };
}

export function polygonAreaCentroid(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const cross = p.x * q.y - q.x * p.y;
    a += cross;
    cx += (p.x + q.x) * cross;
    cy += (p.y + q.y) * cross;
  }
  a /= 2;
  return { area: Math.abs(a), cx: cx / (6 * a), cy: cy / (6 * a) };
}

// The right half carries the thrust from the crown down to the right
// springing. At the crown the left half pushes on it with a horizontal
// force H at height y0. Past joint j it has also taken the weight S of the
// blocks between, whose moment about the origin is Mx = sum(x_i W_i). The
// resultant (H, -S) then crosses joint j, running from its inner end I to
// its outer end E, at the fraction t = num / den with
//   num = H I.y - H y0 + S I.x - Mx,   den = -S dx - H dy,
// where (dx, dy) = E - I. Thrust that really crosses the joint outwards,
// from the crown side, has den < 0.
// The arch scaled so its springings sit about one unit from the crown,
// which keeps the conditions below well scaled whatever the arch's size.
// Crossings t are the same in both; H scales with size squared, y0 with size.
function normalise(arch) {
  const L = Math.max(...arch.joints.map((j) => Math.max(Math.abs(j.inner.x), Math.abs(j.outer.x))));
  const sc = (p) => ({ x: p.x / L, y: p.y / L });
  return {
    L,
    joints: arch.joints.map((j) => ({ centre: sc(j.centre), inner: sc(j.inner), outer: sc(j.outer) })),
    blocks: arch.blocks.map((b) => ({ area: b.area / (L * L), cx: b.cx / L, cy: b.cy / L })),
  };
}

function joints(arch) {
  const { joints: js, blocks } = arch;
  const crown = blocks.length / 2;
  const out = [];
  let S = 0;
  let Mx = 0;
  for (let j = crown; j < js.length; j++) {
    if (j > crown) {
      const b = blocks[j - 1];
      S += b.area;
      Mx += b.cx * b.area;
    }
    const I = js[j].inner;
    const E = js[j].outer;
    out.push({ j, S, Mx, I, E, dx: E.x - I.x, dy: E.y - I.y });
  }
  return out;
}

export function crossings(arch, H, y0) {
  return joints(arch).map(({ S, Mx, I, dx, dy }) => {
    const num = H * I.y - H * y0 + S * I.x - Mx;
    const den = -S * dx - H * dy;
    return num / den;
  });
}

// With z = H y0 the conditions d <= t <= 1 - d at every joint are linear in
// (H, z): rows [a, b, c] meaning a H + b z <= c.
function rows(arch, d) {
  const list = [];
  let weight = 0;
  for (const { S, Mx, I, dx, dy } of joints(arch)) {
    weight = S;
    // num - d den <= 0
    list.push([I.y + d * dy, -1, -(S * I.x - Mx) - d * S * dx]);
    // (1 - d) den - num <= 0
    list.push([-(1 - d) * dy - I.y, 1, S * I.x - Mx + (1 - d) * S * dx]);
    // den <= 0: the thrust crosses outwards.
    list.push([-dy, 0, S * dx]);
  }
  list.push([-1, 0, -1e-9 * weight]);
  list.push([1, 0, 1e4 * weight]);
  return { list, weight };
}

// A point of a two-variable linear system, or null if it has none. The
// region is bounded (H is boxed, and each joint bounds z for a given H), so
// if it is not empty one of its corners, where two rows meet, satisfies all.
// Rounding can let a corner pass the rows while just missing a joint, so
// each candidate must also pass `accept`; otherwise the search goes on.
function feasible(list, accept = () => true) {
  const scale = list.map(([a, b, c]) => Math.max(Math.abs(a), Math.abs(b), Math.abs(c), 1));
  for (let i = 0; i < list.length; i++) {
    for (let k = i + 1; k < list.length; k++) {
      const [a1, b1, c1] = list[i];
      const [a2, b2, c2] = list[k];
      const det = a1 * b2 - a2 * b1;
      if (Math.abs(det) < 1e-14 * (Math.abs(a1 * b2) + Math.abs(a2 * b1) + 1e-300)) continue;
      const H = (c1 * b2 - c2 * b1) / det;
      const z = (a1 * c2 - a2 * c1) / det;
      let ok = H > 0;
      for (let m = 0; ok && m < list.length; m++) {
        const [a, b, c] = list[m];
        if (a * H + b * z - c > 1e-10 * scale[m]) ok = false;
      }
      if (ok && accept(H, z)) return { H, z };
    }
  }
  return null;
}

// Accept a corner only if its line really crosses every joint within
// [d, 1 - d], to a millionth of the thickness.
function within(n, d) {
  return (H, z) => crossings(n, H, z / H).every((t) => t >= d - 1e-6 && t <= 1 - d + 1e-6);
}

// The line of thrust that keeps farthest inside the joints: the largest d
// such that every crossing lies in [d, 1 - d]. A negative d means no line
// fits and the best one still leaves the stone by -d of the thickness.
export function bestThrust(arch, { iterations = 40 } = {}) {
  const n = normalise(arch);
  const at = (d) => feasible(rows(n, d).list, within(n, d));
  // Widen the search downwards until some line, however far outside, exists.
  let lo = -4;
  let found = at(lo);
  while (!found && lo > -1e4) {
    lo *= 4;
    found = at(lo);
  }
  if (!found) return null;
  let hi = 0.5;
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    const p = at(mid);
    if (p) {
      lo = mid;
      found = p;
    } else {
      hi = mid;
    }
  }
  const H = found.H * n.L * n.L;
  const y0 = (found.z / found.H) * n.L;
  const weight = rows(n, 0).weight;
  return { margin: lo, H, y0, thrustRatio: found.H / weight, t: crossings(arch, H, y0) };
}

export function stands(arch) {
  const n = normalise(arch);
  return feasible(rows(n, 0).list, within(n, 0)) !== null;
}

// The thinnest ring of this shape that still stands, by bisection between
// a ten-thousandth of the span and 60% of it (less if so thick a ring
// cannot be cut into the blocks). Returns 0 when even the thinnest of
// these stands, null when even the thickest falls.
export const THINNEST = 1e-4;

export function minThickness(curve, span, blocks, { iterations = 30 } = {}) {
  let lo = THINNEST * span;
  let hi = 0.6 * span;
  // Start from the thickest ring that can still be cut into these blocks.
  while (!buildArch(curve, hi, blocks).valid && hi > lo) hi *= 0.9;
  if (!stands(buildArch(curve, hi, blocks))) return null;
  if (stands(buildArch(curve, lo, blocks))) return 0;
  for (let i = 0; i < iterations; i++) {
    const mid = (lo + hi) / 2;
    if (stands(buildArch(curve, mid, blocks))) hi = mid;
    else lo = mid;
  }
  return hi;
}

// Points of the line of thrust on each joint, crown to both springings.
export function thrustPoints(arch, t) {
  const crown = arch.blocks.length / 2;
  const right = t.map((f, i) => {
    const { inner, outer } = arch.joints[crown + i];
    return { x: inner.x + f * (outer.x - inner.x), y: inner.y + f * (outer.y - inner.y), t: f };
  });
  const left = right.slice(1).map((p) => ({ x: -p.x, y: p.y, t: p.t })).reverse();
  return [...left, ...right];
}
