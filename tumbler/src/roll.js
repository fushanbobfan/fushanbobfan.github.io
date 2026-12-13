// Rolling without sliding on a flat floor.
//
// With the normal angle phi of the contact point as the one coordinate, the
// toy's centre of mass moves at speed rho |phi'|, where rho^2 = h^2 + h'^2 is
// its squared distance from the contact point, and the energy per unit mass is
//   E = (k^2 + rho^2) phi'^2 / 2 + g h(phi).
// Lagrange's equation, with R = h + h'' the outline's radius of curvature at
// the contact point, gives
//   (k^2 + rho^2) phi'' + h' R phi'^2 + g h' = 0.
// Rolling resistance adds a drag -beta phi' that takes energy out at the rate
// beta (k^2 + rho^2) phi'^2.
//
// The contact point moves along the floor at R phi', and G moves at
// (h phi', h' phi'). From G's acceleration come the floor's push (normal
// force N) and the grip it must supply (friction F) to keep the toy rolling:
// it would hop if N fell below zero and slide if |F| / N exceeded the
// friction coefficient.

import { heights, phiOf, thetaOf } from './rest.js';
import { curvatureRadius } from './shapes.js';

export const G_ACC = 9.81;

export function createRoll(shape, G, k2, theta, omega = 0) {
  // omega is the turn rate in the roll angle theta; phi runs the other way.
  return { shape, G, k2, phi: phiOf(theta), dphi: -omega, x: 0, t: 0 };
}

function accel(model, phi, dphi, beta) {
  const { h, dh } = model.fns;
  const hv = h(phi);
  const d = dh(phi);
  const R = curvatureRadius(model.shape, phi);
  const inertia = model.k2 + hv * hv + d * d;
  return (-d * R * dphi * dphi - G_ACC * d) / inertia - beta * dphi;
}

export function energy(state) {
  const { h, dh } = heights(state.shape, state.G);
  const hv = h(state.phi);
  const d = dh(state.phi);
  return 0.5 * (state.k2 + hv * hv + d * d) * state.dphi ** 2 + G_ACC * hv;
}

// One fourth-order Runge-Kutta step of length dt.
export function step(state, dt, beta = 0) {
  const model = { shape: state.shape, k2: state.k2, fns: heights(state.shape, state.G) };
  const f = (phi, dphi) => [dphi, accel(model, phi, dphi, beta), curvatureRadius(state.shape, phi) * dphi];
  const { phi, dphi } = state;
  const k1 = f(phi, dphi);
  const k2 = f(phi + (dt / 2) * k1[0], dphi + (dt / 2) * k1[1]);
  const k3 = f(phi + (dt / 2) * k2[0], dphi + (dt / 2) * k2[1]);
  const k4 = f(phi + dt * k3[0], dphi + dt * k3[1]);
  const mix = (i) => (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  state.phi += mix(0);
  state.dphi += mix(1);
  state.x += mix(2);
  state.t += dt;
  return state;
}

export const thetaNow = (state) => thetaOf(state.phi);

// Floor forces per unit mass at the current state: normal push N and the
// sideways grip F, both in m/s^2.
export function floorForces(state, beta = 0) {
  const fns = heights(state.shape, state.G);
  const model = { shape: state.shape, k2: state.k2, fns };
  const { phi, dphi } = state;
  const ddphi = accel(model, phi, dphi, beta);
  const hv = fns.h(phi);
  const d = fns.dh(phi);
  const dd = fns.ddh(phi);
  const ax = hv * ddphi + d * dphi * dphi;
  const ay = d * ddphi + dd * dphi * dphi;
  return { N: G_ACC + ay, F: ax };
}

// Small rocking about a stable rest at normal angle phi0: angular frequency
// from (k^2 + h^2) phi'' + g (R - h) phi = 0.
export function rockingPeriod(shape, G, k2, phi0) {
  const { h } = heights(shape, G);
  const h0 = h(phi0);
  const lift = curvatureRadius(shape, phi0) - h0;
  if (lift <= 0) return Infinity;
  return 2 * Math.PI * Math.sqrt((k2 + h0 * h0) / (G_ACC * lift));
}
