// A soap film standing upright in a frame, thinning as its liquid drains
// down under gravity.
//
// With the liquid flowing between two faces that do not slip, the flux down
// the film is q = rho g h^3 / (12 mu) and mass conservation reads
// dh/dt + dq/dz = 0, with z measured down from the top of the frame. That has
// the similarity solution h = 2 sqrt(mu z / (rho g t)): at every height the
// film thins as 1 / sqrt(t), and at every moment it is thicker lower down, as
// sqrt(z). Real films drain faster than this, by an amount that depends on
// the soap, so the page keeps the shape and lets the rate be chosen: the
// time for the bottom of the film to thin to REFERENCE_THICKNESS.

export const REFERENCE_THICKNESS = 500; // nm
// Where the drained film is thinner than this it has become black film,
// which stops thinning at BLACK_THICKNESS: a few nanometres, two layers of
// soap molecules with almost no water between them.
export const BLACK_ONSET = 30; // nm
export const BLACK_THICKNESS = 8; // nm

// The water-viscosity similarity solution, in nm, for z in metres and t in
// seconds, kept so tests can check that the page's profile has its shape.
export function poiseuilleThickness(z, t, mu = 1e-3, rho = 1000, g = 9.81) {
  return 2 * Math.sqrt((mu * z) / (rho * g * t)) * 1e9;
}

// Thickness in nm at height fraction s (0 at the top of the frame, 1 at the
// bottom) at time t, for a film whose bottom reaches REFERENCE_THICKNESS at
// time tau.
export function drainedThickness(s, t, tau) {
  return REFERENCE_THICKNESS * Math.sqrt(Math.max(0, s) * (tau / t));
}

export function filmThickness(s, t, tau) {
  const h = drainedThickness(s, t, tau);
  return h < BLACK_ONSET ? BLACK_THICKNESS : h;
}

// How far down the black film reaches, as a fraction of the frame: where the
// drained thickness falls to BLACK_ONSET. It grows in proportion to time.
export function blackDepth(t, tau) {
  const r = BLACK_ONSET / REFERENCE_THICKNESS;
  return Math.min(1, (r * r * t) / tau);
}

// Time when the film is thickest-at-the-bottom h0, which is where a run
// starts: a freshly drawn film a few micrometres thick at its foot.
export function startTime(tau, h0 = 3000) {
  const r = REFERENCE_THICKNESS / h0;
  return tau * r * r;
}

// The height fraction where the film has thickness h at time t: the inverse
// of drainedThickness. Bands of one colour move down along this.
export function heightOfThickness(h, t, tau) {
  const r = h / REFERENCE_THICKNESS;
  return (r * r * t) / tau;
}

// Fill a column of thicknesses, one per pixel row, for drawing.
export function profile(rows, t, tau, out = new Float64Array(rows)) {
  for (let i = 0; i < rows; i++) out[i] = filmThickness((i + 0.5) / rows, t, tau);
  return out;
}

// Where a run stops: the black film reaches three quarters of the way down.
export const STOP_DEPTH = 0.75;

export function stopTime(tau) {
  const r = BLACK_ONSET / REFERENCE_THICKNESS;
  return (STOP_DEPTH * tau) / (r * r);
}

// Playback of one drainage run. Frame gaps longer than MAX_GAP seconds (a
// hidden tab) pause the run instead of jumping ahead.
export const MAX_GAP = 0.5;

export function createRun(tau) {
  const start = startTime(tau);
  const end = stopTime(tau);
  let t = start;
  return {
    get t() { return t; },
    get start() { return start; },
    get end() { return end; },
    get done() { return t >= end; },
    // Advance by a frame gap in seconds of wall time. The film thins ever
    // more slowly, so the clock runs at a steady pace in the logarithm of
    // time: `rate` is how many e-folds of film time pass per second. Returns
    // false when the gap was too long to use.
    advance(gap, rate) {
      if (!(gap > 0) || gap > MAX_GAP) return false;
      t = Math.min(end, t * Math.exp(gap * rate));
      return true;
    },
    restart() { t = start; },
    // Share of the run done, 0 to 1, measured in the logarithm of time.
    get share() { return Math.log(t / start) / Math.log(end / start); },
    // Jump to a share of the run, so a new rate keeps the film's stage.
    seek(share) {
      const f = Math.min(1, Math.max(0, share));
      t = f >= 1 ? end : start * Math.pow(end / start, f);
    },
  };
}
