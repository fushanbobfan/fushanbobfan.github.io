// Integrates the linearised bicycle in time, together with where it goes:
// steering turns the heading at the rate (v delta + c delta') cos(lambda) / w,
// with wheelbase w, trail c and steer-axis tilt lambda.

import { matricesAt } from './bike.js';

export const FALLEN = (45 * Math.PI) / 180;
export const FLOPPED = (60 * Math.PI) / 180;

export function startRide(leanRate = 0) {
  return { t: 0, phi: 0, delta: 0, dphi: leanRate, ddelta: 0, x: 0, y: 0, psi: 0, fallen: false };
}

function derivative(bike, v, locked, s) {
  const { M, C, K } = matricesAt(bike, v);
  let aphi;
  let adelta;
  if (locked) {
    aphi = -(C[0][0] * s.dphi + K[0][0] * s.phi) / M[0][0];
    adelta = 0;
  } else {
    const f0 = -(C[0][0] * s.dphi + C[0][1] * s.ddelta + K[0][0] * s.phi + K[0][1] * s.delta);
    const f1 = -(C[1][0] * s.dphi + C[1][1] * s.ddelta + K[1][0] * s.phi + K[1][1] * s.delta);
    const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    aphi = (M[1][1] * f0 - M[0][1] * f1) / det;
    adelta = (M[0][0] * f1 - M[1][0] * f0) / det;
  }
  const yawRate = ((v * s.delta + bike.trail * s.ddelta) * Math.cos(bike.steerTilt)) / bike.wheelbase;
  return {
    phi: s.dphi,
    delta: locked ? 0 : s.ddelta,
    dphi: aphi,
    ddelta: adelta,
    x: v * Math.cos(s.psi),
    y: v * Math.sin(s.psi),
    psi: yawRate,
  };
}

const KEYS = ['phi', 'delta', 'dphi', 'ddelta', 'x', 'y', 'psi'];

function offset(s, d, h) {
  const out = { ...s };
  for (const k of KEYS) out[k] = s[k] + h * d[k];
  return out;
}

// One classical Runge-Kutta step of length dt. A bike that has leaned past
// 45 degrees, or whose front wheel has swung past 60 degrees, has fallen and
// stays where it fell.
export function step(bike, v, s, dt, locked = false) {
  if (s.fallen) return s;
  const k1 = derivative(bike, v, locked, s);
  const k2 = derivative(bike, v, locked, offset(s, k1, dt / 2));
  const k3 = derivative(bike, v, locked, offset(s, k2, dt / 2));
  const k4 = derivative(bike, v, locked, offset(s, k3, dt));
  const next = { ...s, t: s.t + dt };
  for (const k of KEYS) next[k] = s[k] + (dt / 6) * (k1[k] + 2 * k2[k] + 2 * k3[k] + k4[k]);
  if (Math.abs(next.phi) > FALLEN || Math.abs(next.delta) > FLOPPED) next.fallen = true;
  return next;
}

// Runs for `duration` seconds in steps of dt and returns every state.
export function ride(bike, v, leanRate, duration, dt = 0.005, locked = false) {
  let s = startRide(leanRate);
  const states = [s];
  const n = Math.round(duration / dt);
  for (let i = 0; i < n && !s.fallen; i++) {
    s = step(bike, v, s, dt, locked);
    states.push(s);
  }
  return states;
}
