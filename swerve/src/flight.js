// A pitch from release to home plate, flown twice: once with its spin and
// once without, aimed so the spinless ball would cross the middle of the
// strike zone. The gap between the two at the plate is what the spin did.

import { BASEBALL, acceleration, add, scale, spinVector } from './ball.js';

export const MPH = 0.44704; // m/s per mile per hour

export const FIELD = {
  releaseHeight: 1.8, // m above the ground, a typical overhand release
  plateDistance: 16.0, // m from the release point to the front of home plate, 18.0 m from the rubber less about 2 m the hand reaches in front of it
  target: 0.75, // m, the middle of the strike zone
  zoneBottom: 0.46,
  zoneTop: 1.07,
  plateWidth: 0.432, // 17 inches
};

const DT = 0.001;

function rk4(ball, p, v, omega, dt) {
  const k1v = acceleration(ball, v, omega);
  const k1p = v;
  const v2 = add(v, scale(k1v, dt / 2));
  const k2v = acceleration(ball, v2, omega);
  const k2p = v2;
  const v3 = add(v, scale(k2v, dt / 2));
  const k3v = acceleration(ball, v3, omega);
  const k3p = v3;
  const v4 = add(v, scale(k3v, dt));
  const k4v = acceleration(ball, v4, omega);
  const k4p = v4;
  const mix = (a, b, c, d) => add(add(a, scale(add(b, c), 2)), d);
  return {
    p: add(p, scale(mix(k1p, k2p, k3p, k4p), dt / 6)),
    v: add(v, scale(mix(k1v, k2v, k3v, k4v), dt / 6)),
  };
}

const lerp = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f);

// Fly the ball until it passes x = xEnd or reaches the ground. Returns every
// step and the state where the flight ended, interpolated onto the plate or
// the ground, with `reached` saying which.
export function fly(ball, p0, v0, omega, xEnd, tMax = 4) {
  let s = { t: 0, p: p0, v: v0 };
  const samples = [s];
  while (s.t < tMax) {
    const n = rk4(ball, s.p, s.v, omega, DT);
    const next = { t: s.t + DT, p: n.p, v: n.v };
    const crossPlate = next.p[0] >= xEnd;
    const crossGround = next.p[2] <= 0;
    if (crossPlate || crossGround) {
      const fPlate = crossPlate ? (xEnd - s.p[0]) / (next.p[0] - s.p[0]) : Infinity;
      const fGround = crossGround ? s.p[2] / (s.p[2] - next.p[2]) : Infinity;
      const f = Math.min(fPlate, fGround);
      const end = { t: s.t + f * DT, p: lerp(s.p, next.p, f), v: lerp(s.v, next.v, f) };
      samples.push(end);
      return { samples, end, reached: fPlate <= fGround };
    }
    samples.push(next);
    s = next;
  }
  return { samples, end: s, reached: false };
}

// The upward launch angle (radians) at which a spinless ball thrown at
// `speed` crosses the plate at the target height.
export function aim(ball, speed, field = FIELD) {
  const heightAt = (theta) => {
    const v0 = [speed * Math.cos(theta), 0, speed * Math.sin(theta)];
    const f = fly(ball, [0, 0, field.releaseHeight], v0, [0, 0, 0], field.plateDistance);
    // A throw that lands short counts as far too low.
    return f.reached ? f.end.p[2] : f.end.p[0] - field.plateDistance;
  };
  let lo = -0.35;
  let hi = 0.6;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (heightAt(mid) < field.target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// A pitch: speed in mph, spin in rev/min, the clock direction the spin
// pushes the ball and the share of the spin that pushes.
export function pitch({ mph, rpm, clock, efficiency }, ball = BASEBALL, field = FIELD) {
  const speed = mph * MPH;
  const theta = aim(ball, speed, field);
  const dir = [Math.cos(theta), 0, Math.sin(theta)];
  const p0 = [0, 0, field.releaseHeight];
  const v0 = scale(dir, speed);
  const omega = spinVector(dir, rpm, clock, efficiency);
  const real = fly(ball, p0, v0, omega, field.plateDistance);
  const ghost = fly(ball, p0, v0, [0, 0, 0], field.plateDistance);
  // Where a ball that kept going straight along its launch line would cross.
  const lineHeight = field.releaseHeight + Math.tan(theta) * field.plateDistance;
  const at = real.end;
  return {
    theta,
    real,
    ghost,
    reached: real.reached,
    time: at.t,
    plateSpeed: Math.hypot(...at.v),
    up: at.p[2] - ghost.end.p[2],
    right: at.p[1] - ghost.end.p[1],
    drop: lineHeight - at.p[2],
    ghostDrop: lineHeight - ghost.end.p[2],
    lineHeight,
    // Whether the ball ever gains height on its way to the plate.
    climbs: real.samples.some((s) => s.v[2] > 0),
  };
}
