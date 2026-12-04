import { DEG, boatSpeed } from './sail.js';

// A race to a mark straight upwind (or straight downwind) at a fixed angle
// off the wind: one leg on each tack, turning on the line from which the
// other tack fetches the mark. Distances are in metres, times in seconds.
// x runs across the wind, y into it (up the picture).

// The two legs of a zigzag at `deg` off the wind to a mark `distance` away.
// Upwind the boat makes distance·tan of its angle across the wind on each
// leg; downwind the same, measured from dead astern.
export function legs(deg, distance, upwind = true) {
  const off = upwind ? deg : 180 - deg;
  const half = distance / 2;
  const across = half * Math.tan(off * DEG);
  const along = Math.hypot(half, across);
  const sign = upwind ? 1 : -1;
  return [
    { heading: deg, dx: across, dy: sign * half, length: along },
    { heading: -deg, dx: -across, dy: sign * half, length: along },
  ];
}

// One boat's race: its speed on the angle it sails, its progress straight to
// the mark (the velocity made good) and how long it takes, or Infinity when
// it cannot sail that angle or the angle takes it no nearer the mark.
export function race(deg, W, craft, distance, upwind = true) {
  const speed = boatSpeed(deg * DEG, W, craft).speed;
  const off = upwind ? deg : 180 - deg;
  if (!(off < 90)) {
    return { deg, speed, vmg: 0, path: legs(0, 0, upwind), length: Infinity, time: Infinity };
  }
  const path = legs(deg, distance, upwind);
  const length = path[0].length + path[1].length;
  const time = speed > 0 ? length / speed : Infinity;
  const vmg = speed * Math.abs(Math.cos(deg * DEG));
  return { deg, speed, vmg, path, length, time };
}

// Where a racing boat is `t` seconds after the start, from the start at the
// origin; it waits at the mark once it gets there.
export function positionAt(r, t) {
  if (!(r.speed > 0) || !Number.isFinite(r.time)) return { x: 0, y: 0, leg: 0, done: false };
  let d = Math.max(0, t) * r.speed;
  let x = 0;
  let y = 0;
  if (d >= r.length) {
    for (const leg of r.path) { x += leg.dx; y += leg.dy; }
    return { x, y, leg: r.path.length - 1, done: true };
  }
  for (let i = 0; i < r.path.length; i += 1) {
    const leg = r.path[i];
    if (d <= leg.length) {
      const f = leg.length > 0 ? d / leg.length : 1;
      return { x: x + leg.dx * f, y: y + leg.dy * f, leg: i, done: false };
    }
    d -= leg.length;
    x += leg.dx;
    y += leg.dy;
  }
  return { x, y, leg: r.path.length - 1, done: true };
}

// Three boats for a race: one pinching closer to the wind than the best
// angle, one at the best angle, one sailing freer. `best` is the heading of
// best progress, from bestVmg(); offsets are clipped to sailable headings
// that still lead towards the mark, at least 5° short of square to the wind.
export function fleet(best, noGo, upwind = true) {
  if (best === null) return [];
  const lo = upwind ? noGo : 95;
  const hi = upwind ? 85 : 180;
  const clip = (d) => Math.max(lo, Math.min(hi, d));
  const names = upwind ? ['pinching', 'best angle', 'sailing free'] : ['running deeper', 'best angle', 'reaching wider'];
  const degs = upwind ? [clip(best - 10), best, clip(best + 15)] : [clip(best + 15), best, clip(best - 20)];
  return degs.map((deg, i) => ({ name: names[i], deg }));
}
