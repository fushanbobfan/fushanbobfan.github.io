// How the gap between the spinning pitch and the spinless one opens up on
// the way to the plate. The spin's push is roughly steady, so the gap grows
// roughly with the square of the time: most of it opens at the very end.

export const SWING = 0.15; // s, roughly how long a big-league swing takes from start to contact

// Position of a flight where it reaches distance x, between stored steps.
export function atDistance(flight, x) {
  const s = flight.samples;
  if (x <= s[0].p[0]) return s[0].p;
  if (x >= s.at(-1).p[0]) return s.at(-1).p;
  let lo = 0;
  let hi = s.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (s[mid].p[0] <= x) lo = mid;
    else hi = mid;
  }
  const f = (x - s[lo].p[0]) / (s[hi].p[0] - s[lo].p[0]);
  return s[lo].p.map((v, i) => v + (s[hi].p[i] - v) * f);
}

// The gap (m) between the two balls as each passes the same distance from
// the release, at every step of the spinning ball's flight.
export function gapCurve(result) {
  return result.real.samples.map(({ t, p }) => {
    const g = atDistance(result.ghost, p[0]);
    return { t, x: p[0], gap: Math.hypot(p[1] - g[1], p[2] - g[2]) };
  });
}

// A field of the curve at time t, between stored steps.
export function curveAt(curve, t, key) {
  if (t <= curve[0].t) return curve[0][key];
  for (let i = 1; i < curve.length; i++) {
    if (curve[i].t >= t) {
      const f = (t - curve[i - 1].t) / (curve[i].t - curve[i - 1].t);
      return curve[i - 1][key] + (curve[i][key] - curve[i - 1][key]) * f;
    }
  }
  return curve.at(-1)[key];
}

// The share of the final gap that opens during the last `window` seconds
// before the ball arrives, with the time, gap and distance left where that
// stretch starts.
export function lateShare(result, window = SWING) {
  const curve = gapCurve(result);
  const end = curve.at(-1);
  const start = Math.max(0, end.t - window);
  const before = curveAt(curve, start, 'gap');
  return {
    curve,
    start,
    before,
    total: end.gap,
    share: end.gap > 0 ? (end.gap - before) / end.gap : 0,
    distanceLeft: end.x - curveAt(curve, start, 'x'),
  };
}
