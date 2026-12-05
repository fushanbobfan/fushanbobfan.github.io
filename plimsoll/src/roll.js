// Letting go of a heeled ship: it rolls about G under the righting moment.
//
// Per metre of length the ship's mass is rho * A and buoyancy pushes up with
// rho * g * A, so with radius of gyration k about G the roll obeys
//   phi'' = -g GZ(phi) / k^2 - DAMPING * phi'.
// The water level is found afresh at every heel, as if the ship rose and sank
// to its new waterline at once.

import { gzAt } from './hydrostatics.js';
import { BEAM } from './hulls.js';

export const G = 9.81;
// A common rule of thumb puts a ship's radius of gyration in roll at 0.35 to
// 0.45 of its beam.
export const GYRATION = 0.4 * BEAM;
// Linear damping in 1/s: an 8 s roll loses about a third of its swing a cycle.
export const DAMPING = 0.1;
const STEP = 1 / 240;

export function wrap(phi) {
  const t = Math.PI * 2;
  let a = ((phi + Math.PI) % t + t) % t - Math.PI;
  if (a === -Math.PI) a = Math.PI;
  return a;
}

function accel(section, phi, omega) {
  return (-G * gzAt(section, phi)) / GYRATION ** 2 - DAMPING * omega;
}

// One fourth-order Runge-Kutta step of the roll.
export function rollStep(section, state, dt) {
  const { phi, omega } = state;
  const k1p = omega;
  const k1w = accel(section, phi, omega);
  const k2p = omega + (dt / 2) * k1w;
  const k2w = accel(section, phi + (dt / 2) * k1p, k2p);
  const k3p = omega + (dt / 2) * k2w;
  const k3w = accel(section, phi + (dt / 2) * k2p, k3p);
  const k4p = omega + dt * k3w;
  const k4w = accel(section, phi + dt * k3p, k4p);
  return {
    phi: wrap(phi + (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p)),
    omega: omega + (dt / 6) * (k1w + 2 * k2w + 2 * k3w + k4w),
  };
}

// Advance the roll by `seconds` in small steps.
export function advance(section, state, seconds) {
  let s = state;
  let left = seconds;
  while (left > 1e-12) {
    const dt = Math.min(STEP, left);
    s = rollStep(section, s, dt);
    left -= dt;
  }
  return s;
}

// The ship has come to rest when it barely moves, barely leans on, and a
// small push either way would bring it back. A ship let go just off an
// unsteady balance (upright with GM a little below zero) starts with almost
// no pull, but the pull grows as it leans, so it has not come to rest.
export function settled(section, state) {
  if (Math.abs(state.omega) >= 2e-4 || Math.abs(accel(section, state.phi, 0)) >= 2e-4) return false;
  const nudge = 0.5 * Math.PI / 180;
  return accel(section, state.phi + nudge, 0) < 0 && accel(section, state.phi - nudge, 0) > 0;
}

// Small rolls of a ship with positive GM take T = 2 pi k / sqrt(g GM).
export function rollPeriod(gm) {
  return gm > 0 ? (2 * Math.PI * GYRATION) / Math.sqrt(G * gm) : null;
}
