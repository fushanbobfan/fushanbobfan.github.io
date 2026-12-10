// A row of steel balls, each hung from its own pivot on a light rigid string,
// swinging in one vertical plane. Neighbours push on each other through Hertz
// contact, or, in the textbook picture, bounce off each other instantly one
// pair at a time.

export const G = 9.81;
export const STEEL = { density: 7850, young: 200e9, poisson: 0.29 };
// Balls of other materials, the same size as the steel ones.
export const MATERIALS = {
  steel: STEEL,
  carbide: { density: 15600, young: 600e9, poisson: 0.22 },
  aluminium: { density: 2700, young: 70e9, poisson: 0.33 },
};
export const DEFAULTS = {
  count: 5,
  radius: 0.0125,
  length: 0.2,
  gap: 0,
  restitution: 1,
  mode: 'hertz',
  drag: 0.01,
};
// The bounce is calibrated for two balls meeting at this speed.
export const REFERENCE_SPEED = 0.5;
// Contact steps keep ω dt below this, with ω the contact's own frequency.
const CONTACT_STEP = 0.01;
const FREE_STEP = 5e-4;
const MIN_STEP = 1e-9;
// Two balls this close count as touching in the instant-bounce model.
const TOUCH = 1e-9;
// An impact has ended once no pair has pushed for this long.
const QUIET = 1e-3;
const MAX_SAMPLES = 40000;
// A pair pressing harder than this, or bouncing faster than BOUNCE_MIN, is in
// an impact. Pairs closing at a tenth of the incoming speed or more that will
// meet within LOOKAHEAD keep the impact open.
const PUSH_MIN = 1;
const BOUNCE_MIN = 1e-6;
const LOOKAHEAD = 0.05;
const LONGEST = 0.3;

export function ballMass(radius, density = STEEL.density) {
  return density * (4 / 3) * Math.PI * radius ** 3;
}

// F = K δ^{3/2} for two identical spheres pressed together by δ.
export function hertzStiffness(radius, young = STEEL.young, poisson = STEEL.poisson) {
  const eStar = young / (2 * (1 - poisson * poisson));
  return (4 / 3) * eStar * Math.sqrt(radius / 2);
}

// F = K δ^{3/2} for two spheres of radius R of materials a and b:
// K = (4/3) E* sqrt(R/2), with 1/E* = (1 - νa²)/Ea + (1 - νb²)/Eb.
export function pairStiffness(radius, a, b) {
  const eStar = 1 / ((1 - a.poisson ** 2) / a.young + (1 - b.poisson ** 2) / b.young);
  return (4 / 3) * eStar * Math.sqrt(radius / 2);
}

// Deepest squeeze and time in contact for a free Hertz collision at closing
// speed v between bodies of reduced mass m.
export function hertzCollision(stiffness, reducedMass, speed) {
  const squeeze = ((5 * reducedMass * speed * speed) / (4 * stiffness)) ** 0.4;
  return { squeeze, duration: (2.9432 * squeeze) / speed };
}

// Two free bodies colliding head on with F = K δ^{3/2} (1 + α δ'); returns the
// ratio of separating to closing speed. Integrated in the relative coordinate.
export function bounceOf(stiffness, reducedMass, speed, alpha) {
  const { duration } = hertzCollision(stiffness, reducedMass, speed);
  const dt = duration / 4000;
  let d = 0;
  let v = speed;
  const acc = (dd, vv) => (dd > 0 ? -Math.max(0, stiffness * dd ** 1.5 * (1 + alpha * vv)) / reducedMass : 0);
  let a = acc(d, v);
  for (let i = 0; i < 40000; i++) {
    const vh = v + 0.5 * dt * a;
    d += dt * vh;
    a = acc(d, vh);
    v = vh + 0.5 * dt * a;
    if (d <= 0 && i > 2) break;
  }
  return -v / speed;
}

// The Hunt-Crossley damping α that gives restitution e at REFERENCE_SPEED.
export function dampingFor(stiffness, reducedMass, restitution) {
  if (restitution >= 1) return 0;
  let lo = 0;
  let hi = 1;
  while (bounceOf(stiffness, reducedMass, REFERENCE_SPEED, hi) > restitution) hi *= 2;
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    if (bounceOf(stiffness, reducedMass, REFERENCE_SPEED, mid) > restitution) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function makeCradle(options = {}) {
  const o = { ...DEFAULTS, ...options };
  const n = o.count;
  const materials = Array.from({ length: n }, (_, i) => (o.materials && o.materials[i]) || 'steel');
  const masses = Float64Array.from({ length: n }, (_, i) => (
    o.masses ? o.masses[i] : ballMass(o.radius, MATERIALS[materials[i]].density)));
  const spacing = 2 * o.radius + o.gap;
  const pivots = Float64Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * spacing);
  // Each pair of neighbours has its own stiffness and, when the bounce is
  // below 1, its own damping calibrated for that pair's masses.
  const stiffness = Float64Array.from({ length: n - 1 }, (_, i) => (
    pairStiffness(o.radius, MATERIALS[materials[i]], MATERIALS[materials[i + 1]])));
  const alpha = Float64Array.from({ length: n - 1 }, (_, i) => {
    if (o.mode !== 'hertz') return 0;
    const reduced = (masses[i] * masses[i + 1]) / (masses[i] + masses[i + 1]);
    return dampingFor(stiffness[i], reduced, o.restitution);
  });
  const c = {
    n,
    radius: o.radius,
    length: o.length,
    gap: o.gap,
    mode: o.mode,
    restitution: o.restitution,
    drag: o.drag,
    materials,
    masses,
    pivots,
    stiffness,
    alpha,
    theta: new Float64Array(n),
    omega: new Float64Array(n),
    acc: new Float64Array(n),
    forces: new Float64Array(n - 1),
    time: 0,
    pushing: false,
    episode: null,
    firstEpisode: null,
    lastEpisode: null,
    impacts: 0,
    prev: new Float64Array(n),
    prevEnergy: 0,
  };
  accelerations(c, c.theta, c.omega, c.acc);
  return c;
}

export function position(c, i, theta = c.theta[i]) {
  return { x: c.pivots[i] + c.length * Math.sin(theta), y: -c.length * Math.cos(theta) };
}

// Horizontal velocity of each ball.
export function velocities(c, out = new Float64Array(c.n)) {
  for (let i = 0; i < c.n; i++) out[i] = c.omega[i] * c.length * Math.cos(c.theta[i]);
  return out;
}

function pairGeometry(c, theta, omega, i) {
  const L = c.length;
  const si = Math.sin(theta[i]);
  const ci = Math.cos(theta[i]);
  const sj = Math.sin(theta[i + 1]);
  const cj = Math.cos(theta[i + 1]);
  const dx = c.pivots[i + 1] + L * sj - (c.pivots[i] + L * si);
  const dy = -L * cj + L * ci;
  const d = Math.hypot(dx, dy);
  const nx = dx / d;
  const ny = dy / d;
  // Ball velocity is ω L (cos θ, sin θ); a is that direction projected on n.
  const ai = nx * ci + ny * si;
  const aj = nx * cj + ny * sj;
  const closing = L * (omega[i] * ai - omega[i + 1] * aj);
  return { overlap: 2 * c.radius - d, closing, ai, aj };
}

function accelerations(c, theta, omega, out) {
  const { n, length: L, masses } = c;
  for (let i = 0; i < n; i++) out[i] = (-G * Math.sin(theta[i])) / L - c.drag * omega[i];
  if (c.mode !== 'hertz') {
    c.forces.fill(0);
    return false;
  }
  let pushing = false;
  for (let i = 0; i < n - 1; i++) {
    const p = pairGeometry(c, theta, omega, i);
    let f = 0;
    if (p.overlap > 0) {
      f = Math.max(0, c.stiffness[i] * p.overlap ** 1.5 * (1 + c.alpha[i] * p.closing));
      if (f > PUSH_MIN) pushing = true;
      out[i] -= (f * p.ai) / (masses[i] * L);
      out[i + 1] += (f * p.aj) / (masses[i + 1] * L);
    }
    c.forces[i] = f;
  }
  return pushing;
}

// Largest step that keeps every contact, present or about to start, resolved.
function stepSize(c) {
  let dt = FREE_STEP;
  for (let i = 0; i < c.n - 1; i++) {
    const p = pairGeometry(c, c.theta, c.omega, i);
    if (c.mode === 'hertz') {
      const m = (c.masses[i] * c.masses[i + 1]) / (c.masses[i] + c.masses[i + 1]);
      for (let k = 0; k < 3; k++) {
        const squeeze = p.overlap + Math.max(p.closing, 0) * dt;
        if (squeeze <= 0) break;
        const omega = Math.sqrt((1.5 * c.stiffness[i] * Math.sqrt(squeeze)) / m);
        dt = Math.min(dt, CONTACT_STEP / omega);
      }
    } else if (p.closing > 0 && -p.overlap > TOUCH) {
      dt = Math.min(dt, Math.max(-p.overlap / p.closing, 1e-7));
    }
  }
  return Math.max(dt, MIN_STEP);
}

// Instant bounces between touching pairs that are closing, swept until none is
// left: the textbook "one collision at a time" chain.
export function resolveBounces(c) {
  const { n, length: L, masses } = c;
  let fastest = 0;
  for (let sweep = 0; sweep < 20 * n; sweep++) {
    let changed = false;
    for (let i = 0; i < n - 1; i++) {
      const p = pairGeometry(c, c.theta, c.omega, i);
      if (p.overlap < -TOUCH || p.closing <= 1e-12) continue;
      const inv = (p.ai * p.ai) / masses[i] + (p.aj * p.aj) / masses[i + 1];
      const j = ((1 + c.restitution) * p.closing) / inv;
      c.omega[i] -= (j * p.ai) / (masses[i] * L);
      c.omega[i + 1] += (j * p.aj) / (masses[i + 1] * L);
      changed = true;
      fastest = Math.max(fastest, p.closing);
    }
    if (!changed) break;
  }
  return fastest;
}

// One step, no longer than `cap` seconds.
export function step(c, cap = Infinity) {
  const dt = Math.min(stepSize(c), cap);
  const { theta, omega, acc, n } = c;
  // Kept from before the step, since an instant bounce happens inside it.
  if (!c.episode) {
    velocities(c, c.prev);
    c.prevEnergy = energy(c);
  }
  const half = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    half[i] = omega[i] + 0.5 * dt * acc[i];
    theta[i] += dt * half[i];
  }
  c.pushing = accelerations(c, theta, half, acc);
  for (let i = 0; i < n; i++) omega[i] = half[i] + 0.5 * dt * acc[i];
  c.time += dt;
  if (c.mode !== 'hertz') {
    c.pushing = resolveBounces(c) > BOUNCE_MIN;
    accelerations(c, theta, omega, acc);
  }
  track(c, dt);
  return dt;
}

function aboutToMeet(c, incoming) {
  for (let i = 0; i < c.n - 1; i++) {
    const p = pairGeometry(c, c.theta, c.omega, i);
    if (p.closing > 0.1 * incoming && -p.overlap < p.closing * LOOKAHEAD) return true;
  }
  return false;
}

function track(c, dt) {
  if (c.pushing && !c.episode) {
    const before = Float64Array.from(c.prev);
    c.episode = {
      start: c.mode === 'hertz' ? c.time - dt : c.time,
      last: c.time,
      before,
      incoming: Math.max(...before.map(Math.abs)),
      energyBefore: c.prevEnergy,
      samples: [],
      after: null,
    };
  }
  const e = c.episode;
  if (!e) return;
  if (c.pushing) e.last = c.time;
  if (c.mode === 'hertz' && e.samples.length < MAX_SAMPLES) {
    e.samples.push({ t: c.time - e.start, f: Float64Array.from(c.forces) });
  }
  if ((c.time - e.last > QUIET && !aboutToMeet(c, e.incoming)) || c.time - e.start > LONGEST) {
    e.after = velocities(c);
    e.energyAfter = energy(c);
    e.end = e.last;
    c.lastEpisode = e;
    if (!c.firstEpisode) c.firstEpisode = e;
    c.episode = null;
    c.impacts++;
  }
}

// Run for `duration` seconds of model time; stops early after `maxSteps`.
export function advance(c, duration, maxSteps = 200000) {
  const end = c.time + duration;
  let steps = 0;
  // The last step is cut short so that calls add up to exactly the time asked.
  while (c.time < end && steps < maxSteps) {
    step(c, end - c.time);
    steps++;
  }
  return steps;
}

export function energy(c) {
  let e = 0;
  const L = c.length;
  for (let i = 0; i < c.n; i++) {
    e += 0.5 * c.masses[i] * (L * c.omega[i]) ** 2 + c.masses[i] * G * L * (1 - Math.cos(c.theta[i]));
  }
  if (c.mode === 'hertz') {
    for (let i = 0; i < c.n - 1; i++) {
      const { overlap } = pairGeometry(c, c.theta, c.omega, i);
      if (overlap > 0) e += 0.4 * c.stiffness[i] * overlap ** 2.5;
    }
  }
  return e;
}

// Each ball's own energy of motion and height; the small amount stored in a
// squeeze belongs to no ball and is left out.
export function ballEnergies(c, out = new Float64Array(c.n)) {
  const L = c.length;
  for (let i = 0; i < c.n; i++) {
    out[i] = 0.5 * c.masses[i] * (L * c.omega[i]) ** 2 + c.masses[i] * G * L * (1 - Math.cos(c.theta[i]));
  }
  return out;
}

export function momentum(c) {
  const v = velocities(c);
  let p = 0;
  for (let i = 0; i < c.n; i++) p += c.masses[i] * v[i];
  return p;
}

// Lift the first k balls (side 'left') or the last k (side 'right') to the
// angle given, all at rest; any ball not lifted is let hang at rest.
export function lift(c, lifts) {
  c.theta.fill(0);
  c.omega.fill(0);
  for (const { side, count, angle } of lifts) {
    for (let k = 0; k < count; k++) {
      const i = side === 'left' ? k : c.n - 1 - k;
      c.theta[i] = side === 'left' ? -Math.abs(angle) : Math.abs(angle);
    }
  }
  c.episode = null;
  c.firstEpisode = null;
  c.lastEpisode = null;
  c.impacts = 0;
  c.time = 0;
  accelerations(c, c.theta, c.omega, c.acc);
}
