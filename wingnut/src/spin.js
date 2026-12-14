// Torque-free motion of a rigid body. The state is the angular velocity w in
// the body's principal frame and the unit quaternion q that turns body
// coordinates into world coordinates. I holds the principal moments,
// smallest first.

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export function quatMul(a, b) {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

export function rotate(q, v) {
  const u = [q[1], q[2], q[3]];
  const t = cross(u, v).map((x) => 2 * x);
  const ut = cross(u, t);
  return [v[0] + q[0] * t[0] + ut[0], v[1] + q[0] * t[1] + ut[1], v[2] + q[0] * t[2] + ut[2]];
}

// The shortest turn taking unit vector a onto unit vector b.
export function quatFromTo(a, b) {
  const c = dot(a, b);
  if (c < -1 + 1e-12) {
    const side = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const axis = cross(a, side);
    const n = Math.hypot(...axis);
    return [0, axis[0] / n, axis[1] / n, axis[2] / n];
  }
  const axis = cross(a, b);
  const q = [1 + c, axis[0], axis[1], axis[2]];
  const n = Math.hypot(...q);
  return q.map((x) => x / n);
}

// Euler's equations with no torque.
export function wDot(I, w) {
  return [
    ((I[1] - I[2]) * w[1] * w[2]) / I[0],
    ((I[2] - I[0]) * w[2] * w[0]) / I[1],
    ((I[0] - I[1]) * w[0] * w[1]) / I[2],
  ];
}

const qDot = (q, w) => quatMul(q, [0, w[0], w[1], w[2]]).map((x) => x / 2);

// An internal energy sink (flexing parts, sloshing liquid) at rate gamma per
// second. In the body frame it turns L toward lower energy without changing
// its length: D = −γ I₂ (ω − (L·ω / |L|²) L). The body then turns a little
// against the momentum, at η = −(L × D) / |L|², so L stays fixed in space.
export function sink(I, w, gamma) {
  const L = [I[0] * w[0], I[1] * w[1], I[2] * w[2]];
  const L2 = dot(L, L);
  const k = dot(L, w) / L2;
  const D = [0, 1, 2].map((i) => -gamma * I[1] * (w[i] - k * L[i]));
  const eta = cross(L, D).map((x) => -x / L2);
  return { D, eta };
}

function rates(I, w, q, gamma) {
  if (!gamma) return [wDot(I, w), qDot(q, w)];
  const { D, eta } = sink(I, w, gamma);
  const e = wDot(I, w);
  return [
    [e[0] + D[0] / I[0], e[1] + D[1] / I[1], e[2] + D[2] / I[2]],
    qDot(q, [w[0] + eta[0], w[1] + eta[1], w[2] + eta[2]]),
  ];
}

export function step(I, st, h, gamma = 0) {
  const f = (w, q) => rates(I, w, q, gamma);
  const add = (a, b, k) => a.map((x, i) => x + k * b[i]);
  const [k1w, k1q] = f(st.w, st.q);
  const [k2w, k2q] = f(add(st.w, k1w, h / 2), add(st.q, k1q, h / 2));
  const [k3w, k3q] = f(add(st.w, k2w, h / 2), add(st.q, k2q, h / 2));
  const [k4w, k4q] = f(add(st.w, k3w, h), add(st.q, k3q, h));
  const w = st.w.map((x, i) => x + (h / 6) * (k1w[i] + 2 * k2w[i] + 2 * k3w[i] + k4w[i]));
  const q = st.q.map((x, i) => x + (h / 6) * (k1q[i] + 2 * k2q[i] + 2 * k3q[i] + k4q[i]));
  const n = Math.hypot(...q);
  return { w, q: q.map((x) => x / n), t: st.t + h };
}

export const energy = (I, w) => (I[0] * w[0] ** 2 + I[1] * w[1] ** 2 + I[2] * w[2] ** 2) / 2;
export const momentumBody = (I, w) => [I[0] * w[0], I[1] * w[1], I[2] * w[2]];
export const momentumWorld = (I, st) => rotate(st.q, momentumBody(I, st.w));

// Spin at `rate` (radians per second) about principal axis `axis`, its
// direction tipped by `wobble` radians toward the other two axes equally.
// The body is turned so that its angular momentum points straight up.
export function launch(I, axis, rate, wobble) {
  const others = [0, 1, 2].filter((k) => k !== axis);
  const w = [0, 0, 0];
  w[axis] = rate * Math.cos(wobble);
  w[others[0]] = (rate * Math.sin(wobble)) / Math.SQRT2;
  w[others[1]] = (rate * Math.sin(wobble)) / Math.SQRT2;
  const L = momentumBody(I, w);
  const n = Math.hypot(...L);
  return { w, q: quatFromTo(L.map((x) => x / n), [0, 0, 1]), t: 0 };
}

// Spin with the angular momentum along body direction u (a unit vector) and
// the angular velocity of size `rate`, turned so that u points straight up.
export function launchFrom(I, u, rate) {
  const w0 = [u[0] / I[0], u[1] / I[1], u[2] / I[2]];
  const n = Math.hypot(...w0);
  return { w: w0.map((x) => (x * rate) / n), q: quatFromTo(u, [0, 0, 1]), t: 0 };
}

// What a small wobble does about each axis. About the middle axis it grows
// as e^(λt); about the others it circles round at angular frequency ν.
export function smallWobble(I, axis, rate) {
  const [b, c] = [0, 1, 2].filter((k) => k !== axis);
  const s = (rate * rate * (I[axis] - I[b]) * (I[c] - I[axis])) / (I[b] * I[c]);
  return s > 0 ? { grows: true, lambda: Math.sqrt(s) } : { grows: false, nu: Math.sqrt(-s) };
}

// Complete elliptic integral of the first kind K(m), m = k², by the
// arithmetic-geometric mean.
export function ellipticK(m) {
  if (m >= 1) return Infinity;
  let a = 1;
  let b = Math.sqrt(1 - m);
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return Math.PI / (2 * a);
}

// The exact period of the body-frame motion (Landau and Lifshitz, Mechanics,
// section 37): w runs round its closed path on the body once every T. When
// the path circles the middle axis' ends, the body flips twice each period.
export function motionPeriod(I, w) {
  const E2 = 2 * energy(I, w);
  const M2 = momentumBody(I, w).reduce((s, x) => s + x * x, 0);
  const around = M2 > E2 * I[1] ? 2 : 0;
  const [Ia, Ib, Ic] = around === 2 ? I : [I[2], I[1], I[0]];
  const s2 = ((Ic - Ib) * (M2 - E2 * Ia)) / (Ia * Ib * Ic);
  const den = (Ic - Ib) * (M2 - E2 * Ia);
  const m = den > 0 ? ((Ib - Ia) * (E2 * Ic - M2)) / den : 1;
  if (!(s2 > 0) || m >= 1 - 1e-15) return { around, m: 1, period: Infinity };
  return { around, m: Math.max(0, m), period: (4 * ellipticK(Math.max(0, m))) / Math.sqrt(s2) };
}

// Steps a running spin on by `dt` seconds of its own time, at most `h` at a
// time, and notes every moment the spin along `axis` passes through zero
// after a real swing: having been at least 30% of the whole spin since the
// last one. Small wobbles across zero, as about another axis, do not count.
export function advance(I, sim, dt, h = 0.0005) {
  const n = Math.max(1, Math.ceil(dt / h));
  for (let i = 0; i < n; i++) {
    const prev = sim.st;
    sim.st = step(I, prev, dt / n, sim.gamma);
    const a = prev.w[sim.axis];
    const b = sim.st.w[sim.axis];
    if (Math.abs(b) > 0.3 * Math.hypot(...sim.st.w)) sim.armed = true;
    if (sim.armed && ((a > 0 && b <= 0) || (a < 0 && b >= 0))) {
      sim.flips.push(prev.t + (dt / n) * (a / (a - b)));
      sim.armed = false;
    }
    if (sim.st.t - sim.lastSample >= sim.sampleEvery) {
      sim.trace.push({ t: sim.st.t, w: sim.st.w.slice() });
      sim.lastSample = sim.st.t;
      while (sim.trace.length && sim.trace[0].t < sim.st.t - sim.window) sim.trace.shift();
    }
    // A sparser, longer record of the spin for slow changes.
    if (sim.st.t - sim.path[sim.path.length - 1].t >= 1 / 30) {
      sim.path.push({ t: sim.st.t, w: sim.st.w.slice() });
      if (sim.path.length > 1800) sim.path.shift();
    }
  }
  return sim;
}

export function newSim(I, axis, rate, wobble, window = 8, start = null) {
  const st = start || launch(I, axis, rate, wobble);
  const e = [0, 0, 0];
  e[axis] = 1;
  // Which end of the axis starts on top: +1 for its positive end.
  const upEnd = rotate(st.q, e)[2] < 0 ? -1 : 1;
  return {
    st, axis, rate, wobble, upEnd, gamma: 0, lossy: false, flips: [], armed: Math.abs(st.w[axis]) > 0.3 * Math.hypot(...st.w),
    trace: [{ t: 0, w: st.w.slice() }], path: [{ t: 0, w: st.w.slice() }], lastSample: 0, sampleEvery: 1 / 120, window,
  };
}

// The mean time between flips seen so far, or null with fewer than two.
export function meanFlipGap(flips) {
  if (flips.length < 2) return null;
  return (flips[flips.length - 1] - flips[0]) / (flips.length - 1);
}
