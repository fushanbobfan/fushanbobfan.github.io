// A soft coil spring hung from its top and let go, as a chain of point masses
// joined by springs that cannot be squeezed shorter than their closed length,
// together with the continuum solution it should approach.
//
// Positions are depths below the hand in metres, measured downwards.

export const G = 9.81;

// A toy spring of the soft, heavy kind sold as a toy: 200 g, 1 N/m for the
// whole spring, 6 cm long with all its coils touching.
export const TOY = { mass: 0.2, stiffness: 1, closedLength: 0.06, weight: 0, coils: 80 };

// The radius of a weight as dense as a tennis ball, which is 57 g and 3.35 cm
// in radius. Only the picture and the floor use it.
export function weightRadius(weight) {
  return weight > 0 ? 0.0335 * Math.cbrt(weight / 0.057) : 0;
}

// The collapse time formula as text, simpler when nothing hangs on the bottom.
export function collapseFormula(weight) {
  return weight > 0 ? '√(M (M + 3w) / (3k (M + w)))' : '√(M / 3k)';
}

// The rope's starting speed of the top as text.
export function kickFormula(weight) {
  return weight > 0 ? '(M + w) g / √(k M)' : 'g √(M / k)';
}

export function makeSpring(options = {}) {
  const s = { ...TOY, ...options };
  const n = s.coils;
  if (!(n >= 3)) throw new RangeError('a spring needs at least 3 coils');
  const nodeMass = new Float64Array(n).fill(s.mass / n);
  // A weight hung on the bottom is fixed to the last coil.
  nodeMass[n - 1] += s.weight;
  // Each of the n - 1 pieces is n - 1 times stiffer than the whole spring.
  const ks = s.stiffness * (n - 1);
  // How far each piece is stretched past closed while the spring hangs.
  const stretch = new Float64Array(n - 1);
  let below = 0;
  for (let i = n - 1; i > 0; i--) {
    below += nodeMass[i];
    stretch[i - 1] = (below * G) / ks;
  }
  return { ...s, n, nodeMass, ks, gap: s.closedLength / (n - 1), stretch };
}

// The spring hanging at rest from a hand at depth 0: each piece carries the
// weight of everything below it.
export function hanging(spring) {
  const { n, gap, stretch } = spring;
  const x = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) x[i + 1] = x[i] + gap + stretch[i];
  return { t: 0, x, v: new Float64Array(n), closedAt: null };
}

// A step size that resolves the fastest vibration of one piece.
export function stepSize(spring) {
  let m = Infinity;
  for (const w of spring.nodeMass) m = Math.min(m, w);
  return 0.05 * Math.sqrt(m / spring.ks);
}

// Weighted least-squares fit of a non-decreasing sequence (pool adjacent
// violators). Within each pooled block the weighted mean is kept, so momentum
// is kept when the weights are masses.
export function nonDecreasing(values, weights) {
  const n = values.length;
  const mean = new Float64Array(n);
  const weight = new Float64Array(n);
  const start = new Int32Array(n);
  let blocks = 0;
  for (let i = 0; i < n; i++) {
    mean[blocks] = values[i];
    weight[blocks] = weights[i];
    start[blocks] = i;
    blocks++;
    while (blocks > 1 && mean[blocks - 2] > mean[blocks - 1]) {
      const w = weight[blocks - 2] + weight[blocks - 1];
      mean[blocks - 2] = (mean[blocks - 2] * weight[blocks - 2] + mean[blocks - 1] * weight[blocks - 1]) / w;
      weight[blocks - 2] = w;
      blocks--;
    }
  }
  const out = new Float64Array(n);
  for (let b = 0; b < blocks; b++) {
    const end = b + 1 < blocks ? start[b + 1] : n;
    for (let i = start[b]; i < end; i++) out[i] = mean[b];
  }
  return out;
}

// One step of free fall after release. Spring forces and gravity change the
// velocities; then the smallest change in velocity, measured by kinetic
// energy, that stops any two neighbouring coils from passing closer than
// their closed gap during the step is applied. Coils that meet lose their
// closing speed, as in a perfectly inelastic collision, and momentum is kept.
// Nothing holds them together afterwards: the spring below may pull a coil
// away again.
export function step(state, h, spring) {
  const { n, nodeMass, ks, gap } = spring;
  const { x } = state;
  const v = Float64Array.from(state.v);
  for (let i = 0; i < n; i++) v[i] += G * h;
  for (let i = 0; i < n - 1; i++) {
    const tension = Math.max(0, ks * (x[i + 1] - x[i] - gap));
    v[i] += (tension / nodeMass[i]) * h;
    v[i + 1] -= (tension / nodeMass[i + 1]) * h;
  }
  // Coil i + 1 may not end the step closer than `gap` to coil i:
  // v[i+1] - v[i] >= (gap - (x[i+1] - x[i])) / h. Subtracting the running sum
  // of these bounds turns them into plain ordering, which pooling solves.
  const shift = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) shift[i + 1] = shift[i] + (gap - (x[i + 1] - x[i])) / h;
  const u = new Float64Array(n);
  for (let i = 0; i < n; i++) u[i] = v[i] - shift[i];
  const fitted = nonDecreasing(u, nodeMass);
  const nx = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    v[i] = fitted[i] + shift[i];
    nx[i] = x[i] + v[i] * h;
  }
  const t = state.t + h;
  let closedAt = state.closedAt;
  if (closedAt === null && isClosed(nx, gap)) closedAt = t;
  return { t, x: nx, v, closedAt };
}

// Every coil touching its neighbours, to within a micrometre per gap.
export function isClosed(x, gap) {
  for (let i = 0; i < x.length - 1; i++) if (x[i + 1] - x[i] > gap + 1e-6) return false;
  return true;
}

export function centreOfMass(state, spring) {
  let mx = 0;
  let m = 0;
  for (let i = 0; i < spring.n; i++) {
    mx += spring.nodeMass[i] * state.x[i];
    m += spring.nodeMass[i];
  }
  return mx / m;
}

// The centre of mass of the spring with its weight drawn as a ball whose
// centre hangs one radius below the bottom coil.
export function systemCentre(state, spring) {
  const total = spring.mass + spring.weight;
  return centreOfMass(state, spring) + (spring.weight * weightRadius(spring.weight)) / total;
}

export function momentum(state, spring) {
  let p = 0;
  for (let i = 0; i < spring.n; i++) p += spring.nodeMass[i] * state.v[i];
  return p;
}

// How many coils from the top have closed up into the falling lump: a piece
// counts as closed once it has lost more than half of its hanging stretch.
// Coils that have just met can part again, early on by millimetres to centimetres, before
// the lump catches them for good, so a test for touching would flicker.
export function lumpSize(state, spring) {
  let i = 0;
  while (i < spring.n - 1 && state.x[i + 1] - state.x[i] - spring.gap < 0.5 * spring.stretch[i]) i++;
  return i + 1;
}

// The continuum spring: mass spread evenly along it, no coils. With ξ the
// mass between the top and a point, the hanging spring puts that point at
//   x(ξ) = L ξ / M + g ((M + w) ξ − ξ² / 2) / (k M),
// with L the closed length and w the weight on the bottom. After release a
// lump of closed spring grows from the top. The part below it has not yet
// felt anything, so it hangs still; all momentum, (M + w) g t, sits in the
// lump. The lump's edge is the point x(ξ_f), which gives
//   (M + w) ξ_f² / 2 − ξ_f³ / 3 = k M (M + w) t² / 2,
// and the lump reaches the bottom at t_c² = M (M + 3w) / (3 k (M + w)).
export function continuum(spring) {
  const M = spring.mass;
  const k = spring.stiffness;
  const L = spring.closedLength;
  const w = spring.weight;
  const total = M + w;
  const at = (xi) => (L * xi) / M + (G * (total * xi - (xi * xi) / 2)) / (k * M);
  const length = at(M);
  const collapse = Math.sqrt((M * (M + 3 * w)) / (3 * k * total));
  // ∫ x dξ over the spring, plus the weight at the bottom.
  const moment = (L * M) / 2 + (G * ((total * M * M) / 2 - (M * M * M) / 6)) / (k * M) + w * length;
  const centre0 = moment / total;

  const front = (t) => {
    if (t <= 0) return 0;
    if (t >= collapse) return M;
    const target = (k * M * total * t * t) / 2;
    let lo = 0;
    let hi = M;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if ((total * mid * mid) / 2 - (mid * mid * mid) / 3 < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const top = (t) => {
    if (t <= 0) return 0;
    if (t < collapse) {
      const xi = front(t);
      return at(xi) - (L * xi) / M;
    }
    // The lump hits the bottom and everything moves on together at g t_c.
    const s = t - collapse;
    return length - L + G * collapse * s + (G * s * s) / 2;
  };
  const bottom = (t) => (t < collapse ? length : top(t) + L);
  const centre = (t) => centre0 + (G * Math.max(0, t) * t) / 2;
  return {
    length,
    collapse,
    centre0,
    at,
    front,
    top,
    bottom,
    centre,
    // The rope's top speed just after release. A chain's top coil has mass
    // and needs a few hundredths of a second to reach it.
    kick: (total * G) / Math.sqrt(k * M),
    // How far the top falls before the bottom moves.
    topDrop: length - L,
    ballDrop: (G * collapse * collapse) / 2,
  };
}
