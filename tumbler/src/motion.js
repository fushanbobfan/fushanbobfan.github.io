// A run of the toy rolling after it is let go or pushed: the rolling state,
// plus what the page reports about the run so far.

import { createRoll, step, energy, floorForces, thetaNow, G_ACC } from './roll.js';

export const DT = 1e-3;
// Longest stretch of simulated time one animation frame may advance, so a
// stalled tab does not jump.
const MAX_FRAME = 0.05;

export function startMotion(model, theta, omega = 0) {
  const roll = createRoll(model.s, model.G, model.k2, theta, omega);
  return {
    roll,
    lag: 0,
    minN: Infinity,
    maxGrip: 0,
    turns: [],
    lastDphi: roll.dphi,
    settled: false,
  };
}

export function push(motion, domega) {
  motion.roll.dphi -= domega;
  motion.settled = false;
  motion.turns = [];
}

// Advance by `seconds` of real time in fixed steps.
export function advance(motion, seconds, beta) {
  motion.lag += Math.min(seconds, MAX_FRAME);
  while (motion.lag >= DT) {
    step(motion.roll, DT, beta);
    motion.lag -= DT;
    const f = floorForces(motion.roll, beta);
    motion.minN = Math.min(motion.minN, f.N / G_ACC);
    if (f.N > 0) motion.maxGrip = Math.max(motion.maxGrip, Math.abs(f.F) / f.N);
    // A turning point where the turn in phi goes from rising to falling: one
    // per full swing.
    if (motion.lastDphi > 0 && motion.roll.dphi <= 0) {
      motion.turns.push(motion.roll.t);
      if (motion.turns.length > 8) motion.turns.shift();
    }
    motion.lastDphi = motion.roll.dphi;
  }
  return motion;
}

// Time of the last full swing, once two have been seen.
export function lastSwing(motion) {
  const t = motion.turns;
  return t.length >= 2 ? t[t.length - 1] - t[t.length - 2] : null;
}

export const thetaOfMotion = (motion) => thetaNow(motion.roll);

// The highest the centre of mass can climb with the energy it has now.
export const reach = (motion) => energy(motion.roll) / G_ACC;

// Whether the toy has come to rest at a stable rest: barely turning and with
// almost no energy above that rest.
export function atRest(motion, rests, tol = 2e-7) {
  const e = reach(motion);
  return rests.some((r) => r.stable && e - r.height < tol && Math.abs(motion.roll.dphi) < 0.02);
}
