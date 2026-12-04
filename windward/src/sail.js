// The steady speed of a sailing craft on any heading, from a balance of
// forces: the sail's push forward against the drag of the hull, and the
// sail's push sideways against the keel (or the runners of an iceboat).
// Angles are in radians unless a name says otherwise; speeds in m/s,
// forces in newtons.

export const DEG = Math.PI / 180;
export const RHO_AIR = 1.225;
export const RHO_WATER = 1025;

// A boat's sail never comes closer to the centreline than this (an iceboat's,
// sheeted nearly flat, closer still: its `minSheet`), and never goes further
// out than square across the boat.
export const MIN_SHEET = 10 * DEG;
export const MAX_SHEET = 90 * DEG;

const OSWALD = 0.9;

// Three craft. `area` is the sail area (m²), `aspect` its height squared over
// its area, `stall` the angle of attack at which the flow breaks away, `cd0`
// the sail's own skin drag and `windage` the drag area (m²) of the hull, mast
// and crew in the apparent wind. In the water, `hull` is the skin drag
// coefficient (N per (m/s)²), `hullSpeed` the speed at which the bow wave
// makes the drag climb steeply, `keel` = ½ρ·area·π·aspect·e of the keel or
// centreboard, so that holding a side force F at speed V costs F²/(keel·V²)
// of drag. An iceboat has no keel: its runners hold any side force at a
// fixed drag angle `runnerAngle`, and slide with a constant friction.
// `minSheet` is the closest the boom comes to the centreline.
export const CRAFTS = {
  dinghy: {
    name: 'dinghy',
    label: 'A sailing dinghy',
    area: 7, aspect: 3, stall: 18 * DEG, cd0: 0.03, windage: 0.6,
    hull: 9, hullSpeed: Infinity, friction: 0,
    keel: 0.5 * RHO_WATER * 0.3 * Math.PI * 4 * OSWALD, runnerAngle: 0, minSheet: MIN_SHEET,
  },
  keelboat: {
    name: 'keelboat',
    label: 'A 9 m keelboat',
    area: 40, aspect: 3, stall: 18 * DEG, cd0: 0.03, windage: 2.5,
    hull: 40, hullSpeed: 3.75, friction: 0,
    keel: 0.5 * RHO_WATER * 1.2 * Math.PI * 2 * OSWALD, runnerAngle: 0, minSheet: MIN_SHEET,
  },
  iceboat: {
    name: 'iceboat',
    label: 'An iceboat',
    area: 7, aspect: 4, stall: 18 * DEG, cd0: 0.03, windage: 0.4,
    hull: 0, hullSpeed: Infinity, friction: 15,
    keel: Infinity, runnerAngle: 1 * DEG, minSheet: 4 * DEG,
  },
};

// Lift and drag coefficients of the sail at angle of attack `a`. Below the
// stall it is a wing of finite span: lift rises in a straight line and the
// drag grows with the lift squared. Past the stall it behaves like a flat
// plate, whose push is mostly drag. A smooth step 2° wide joins the two.
export function sailCoefficients(a, craft) {
  const slope = (2 * Math.PI) / (1 + 2 / craft.aspect);
  const clWing = slope * a;
  const cdWing = craft.cd0 + (clWing * clWing) / (Math.PI * OSWALD * craft.aspect);
  const clPlate = 2 * Math.sin(a) * Math.cos(a);
  const cdPlate = craft.cd0 + 2 * Math.sin(a) ** 2;
  const s = 1 / (1 + Math.exp(-(a - craft.stall) / (2 * DEG)));
  return { cl: (1 - s) * clWing + s * clPlate, cd: (1 - s) * cdWing + s * cdPlate };
}

// The wind felt on board when sailing at speed V at angle `beta` off the true
// wind W: the true wind plus the headwind of the boat's own motion. `angle` is
// where it comes from, measured off the bow.
export function apparentWind(V, beta, W) {
  const ahead = W * Math.cos(beta) + V;
  const abeam = W * Math.sin(beta);
  return { speed: Math.hypot(ahead, abeam), angle: Math.atan2(abeam, ahead) };
}

// The drag of the hull and the cost of holding a side force at speed V.
export function resistance(V, side, craft) {
  const hull = craft.hull * V * V * (1 + (V / craft.hullSpeed) ** 4);
  const keel = craft.keel === Infinity ? 0 : (side * side) / (craft.keel * V * V);
  return hull + craft.friction + keel + Math.abs(side) * Math.tan(craft.runnerAngle);
}

// Every force on the craft at speed V, heading `beta` off the wind, with the
// sail meeting the apparent wind at angle of attack `alpha`. Lift is square to
// the apparent wind, drag along it; `drive` is their share along the heading
// and `side` their share square to it. `net` is what is left to speed the boat
// up once the water has taken its share.
export function forces(V, beta, W, craft, alpha) {
  const wind = apparentWind(V, beta, W);
  const q = 0.5 * RHO_AIR * wind.speed * wind.speed;
  const { cl, cd } = sailCoefficients(alpha, craft);
  const lift = q * craft.area * cl;
  const drag = q * (craft.area * cd + craft.windage);
  const g = wind.angle;
  const drive = lift * Math.sin(g) - drag * Math.cos(g);
  const side = lift * Math.cos(g) + drag * Math.sin(g);
  const water = resistance(V, side, craft);
  return {
    apparent: wind.speed, gamma: g, alpha, sheet: g - alpha,
    lift, drag, drive, side, water, net: drive - water,
  };
}

// The angles of attack the sail can take when the apparent wind comes from
// `gamma` off the bow, or null when it is too far ahead to fill the sail.
export function trimRange(gamma, minSheet = MIN_SHEET) {
  const lo = Math.max(0, gamma - MAX_SHEET);
  const hi = Math.min(Math.PI / 2, gamma - minSheet);
  return hi < lo ? null : [lo, hi];
}

// The trim that leaves the most force to drive the boat at speed V: a coarse
// scan, then a golden-section search round the best step.
export function bestTrim(V, beta, W, craft, steps = 48) {
  const range = trimRange(apparentWind(V, beta, W).angle, craft.minSheet);
  if (!range) return null;
  const [lo, hi] = range;
  const at = (a) => forces(V, beta, W, craft, a).net;
  let best = lo;
  let bestNet = -Infinity;
  for (let i = 0; i <= steps; i += 1) {
    const a = lo + ((hi - lo) * i) / steps;
    const n = at(a);
    if (n > bestNet) { bestNet = n; best = a; }
  }
  const h = (hi - lo) / steps;
  let a = Math.max(lo, best - h);
  let b = Math.min(hi, best + h);
  const r = (Math.sqrt(5) - 1) / 2;
  let c = b - r * (b - a);
  let d = a + r * (b - a);
  let fc = at(c);
  let fd = at(d);
  for (let i = 0; i < 24; i += 1) {
    if (fc > fd) { b = d; d = c; fd = fc; c = b - r * (b - a); fc = at(c); }
    else { a = c; c = d; fc = fd; d = a + r * (b - a); fd = at(d); }
  }
  const mid = (a + b) / 2;
  const fm = at(mid);
  return fm >= bestNet ? { alpha: mid, net: fm } : { alpha: best, net: bestNet };
}

// The steady speed on heading `beta`: the fastest speed at which, with the
// best trim, the sail can still match the water's drag. The scan runs up to
// eight times the wind, then bisection pins the speed down. Near the edge of
// the no-go zone the speeds that balance shrink to a sliver narrower than a
// step of the scan, so when no step balances, a golden-section search looks
// for one round the step that came closest. Returns the speed with the forces
// at it, or speed 0 when nothing balances.
export function boatSpeed(beta, W, craft, { steps = 200, top = 8 } = {}) {
  if (!(W > 0)) return { speed: 0, ...stillForces(beta, W, craft) };
  const vmax = top * W;
  const netAt = (V) => {
    const t = bestTrim(V, beta, W, craft, 24);
    return t === null ? -Infinity : t.net;
  };
  const ok = (V) => netAt(V) >= 0;
  const at = (i) => (vmax * i) / steps;
  let last = -1;
  let closest = 1;
  let closestNet = -Infinity;
  for (let i = 1; i <= steps; i += 1) {
    const n = netAt(at(i));
    if (n >= 0) last = i;
    if (n > closestNet) { closestNet = n; closest = i; }
  }
  let lo;
  let hi;
  if (last >= 0) {
    lo = at(last);
    hi = last === steps ? vmax : at(last + 1);
  } else {
    if (closestNet === -Infinity) return { speed: 0, ...stillForces(beta, W, craft) };
    let a = at(closest - 1);
    let b = at(Math.min(steps, closest + 1));
    const r = (Math.sqrt(5) - 1) / 2;
    let c = b - r * (b - a);
    let d = a + r * (b - a);
    let fc = netAt(c);
    let fd = netAt(d);
    for (let i = 0; i < 40 && fc < 0 && fd < 0; i += 1) {
      if (fc > fd) { b = d; d = c; fd = fc; c = b - r * (b - a); fc = netAt(c); }
      else { a = c; c = d; fc = fd; d = a + r * (b - a); fd = netAt(d); }
    }
    if (fc < 0 && fd < 0) return { speed: 0, ...stillForces(beta, W, craft) };
    lo = fd >= 0 ? d : c;
    hi = at(Math.min(steps, closest + 1));
    if (!(hi > lo)) hi = lo;
  }
  for (let i = 0; i < 30; i += 1) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid; else hi = mid;
  }
  const t = bestTrim(lo, beta, W, craft);
  return { speed: lo, ...forces(lo, beta, W, craft, t.alpha) };
}

// The forces on a craft held still, with its sail trimmed for the most
// drive, so the picture still has a sail and a wind when it cannot move.
function stillForces(beta, W, craft) {
  const range = trimRange(beta, craft.minSheet);
  const alpha = range ? range[1] : 0;
  const f = forces(1e-6, beta, W, craft, alpha);
  return { ...f, drive: Math.max(0, f.drive), water: 0, net: 0 };
}

// Speeds on every heading from 0° to 180° off the wind, in steps of `stepDeg`.
export function polar(W, craft, stepDeg = 2) {
  const out = [];
  for (let d = 0; d <= 180 + 1e-9; d += stepDeg) {
    out.push({ deg: d, speed: boatSpeed(d * DEG, W, craft).speed });
  }
  return out;
}

// The best progress straight into the wind and straight away from it, the
// velocity made good, with the heading that gives each.
export function bestVmg(points) {
  let up = { deg: null, vmg: 0 };
  let down = { deg: null, vmg: 0 };
  for (const p of points) {
    const v = p.speed * Math.cos(p.deg * DEG);
    if (v > up.vmg) up = { deg: p.deg, vmg: v };
    if (-v > down.vmg) down = { deg: p.deg, vmg: -v };
  }
  return { up, down };
}

// The edge of the no-go zone: the smallest angle off the wind with any speed,
// or null when no heading moves the craft. Given the wind and the craft, the
// edge found in the polar's steps is narrowed to a whole degree.
export function noGoEdge(points, W = null, craft = null) {
  const p = points.find((q) => q.speed > 0);
  if (!p) return null;
  let edge = p.deg;
  if (craft) {
    while (edge > 0 && boatSpeed((edge - 1) * DEG, W, craft).speed > 0) edge -= 1;
  }
  return edge;
}

// The polar in steps of 2° and the edge of its no-go zone to the degree.
export function polarWithEdge(W, craft) {
  const points = polar(W, craft, 2);
  return { points, noGo: noGoEdge(points, W, craft) };
}
