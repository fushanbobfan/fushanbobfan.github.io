import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from '../src/shapes.js';
import { bodyOf, massOf } from '../src/mass.js';
import { equilibria } from '../src/rest.js';
import { createRoll, step, energy, rockingPeriod, thetaNow, floorForces, G_ACC } from '../src/roll.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const R = 0.06;

function run(state, seconds, dt = 1e-3, beta = 0, each = () => {}) {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    step(state, dt, beta);
    each(state);
  }
  return state;
}

test('without rolling resistance the energy stays put', () => {
  for (const key of ['egg', 'ellipse', 'pebble', 'triangle']) {
    const { G, k2 } = massOf(bodyOf(SHAPES[key], 'shell'), { x: 0.005, y: -0.03 }, 0.4);
    const s = createRoll(SHAPES[key], G, k2, 1.2, 3);
    const E0 = energy(s);
    run(s, 2, 5e-4);
    close(energy(s), E0, 1e-7 * Math.abs(E0), key);
  }
});

test('rolling resistance only ever takes energy out', () => {
  const { G, k2 } = massOf(bodyOf(SHAPES.egg, 'shell'), { x: 0, y: -0.05 }, 0.6);
  const s = createRoll(SHAPES.egg, G, k2, 2.5);
  let last = energy(s);
  run(s, 3, 1e-3, 1.5, (st) => {
    const e = energy(st);
    assert.ok(e <= last + 1e-12, `${e} > ${last}`);
    last = e;
  });
});

test('a weighted disc rocks with the textbook period', () => {
  // Disc of radius R with G a distance d below its centre:
  // T = 2 pi sqrt((k^2 + (R - d)^2) / (g d)).
  const { G, k2 } = massOf(bodyOf(SHAPES.disc, 'shell'), { x: 0, y: -0.04 }, 0.5);
  const d = -G.y;
  const T = 2 * Math.PI * Math.sqrt((k2 + (R - d) ** 2) / (G_ACC * d));
  close(rockingPeriod(SHAPES.disc, G, k2, -Math.PI / 2), T, 1e-12, 'formula');
  const s = createRoll(SHAPES.disc, G, k2, 0.01);
  const ups = [];
  let last = thetaNow(s);
  run(s, 3, 1e-4, 0, (st) => {
    const th = thetaNow(st);
    if (last < 0 && th >= 0) ups.push(st.t);
    last = th;
  });
  close(ups[1] - ups[0], T, 2e-3, 'measured');
});

test('the period of a stable rest matches small rocks of an egg', () => {
  const { G, k2 } = massOf(bodyOf(SHAPES.egg, 'shell'), { x: 0, y: -0.05 }, 0.6);
  const rest = equilibria(SHAPES.egg, G).rests.find((r) => r.stable);
  const T = rockingPeriod(SHAPES.egg, G, k2, rest.phi);
  const s = createRoll(SHAPES.egg, G, k2, rest.theta + 0.005);
  const ups = [];
  let last = thetaNow(s) - rest.theta;
  run(s, 3, 1e-4, 0, (st) => {
    const th = thetaNow(st) - rest.theta;
    if (last < 0 && th >= 0) ups.push(st.t);
    last = th;
  });
  close(ups[1] - ups[0], T, 1e-3, 'egg');
});

test('rolling without sliding carries a disc forward by its turn times its radius', () => {
  const { G, k2 } = massOf(bodyOf(SHAPES.disc, 'shell'), { x: 0, y: -0.03 }, 0.3);
  const s = createRoll(SHAPES.disc, G, k2, 2);
  const th0 = thetaNow(s);
  run(s, 0.2, 1e-4);
  // Turning clockwise (theta falling) rolls it to the right.
  close(s.x, -(thetaNow(s) - th0) * R, 1e-9, 'distance');
});

test('let go off its rest, a roly-poly toy rocks and settles upright', () => {
  const { G, k2 } = massOf(bodyOf(SHAPES.egg, 'shell'), { x: 0, y: -0.05 }, 0.6);
  const s = createRoll(SHAPES.egg, G, k2, 2.8);
  run(s, 20, 1e-3, 1.5);
  close(thetaNow(s), equilibria(SHAPES.egg, G).rests.find((r) => r.stable).theta, 1e-3, 'upright');
  close(s.dphi, 0, 1e-3, 'still');
});

test('the floor pushes with g when the toy is at rest, and needs no grip', () => {
  const { G, k2 } = massOf(bodyOf(SHAPES.disc, 'shell'), { x: 0, y: -0.02 }, 0.4);
  const f = floorForces(createRoll(SHAPES.disc, G, k2, 0));
  close(f.N, G_ACC, 1e-12, 'N');
  close(f.F, 0, 1e-12, 'F');
});

test('the floor forces match the acceleration of the centre of mass', () => {
  const { G, k2 } = massOf(bodyOf(SHAPES.pebble), { x: 0.01, y: -0.02 }, 0.3);
  const s = createRoll(SHAPES.pebble, G, k2, 1, 4);
  const dt = 1e-5;
  const at = (st) => {
    const c = Math.cos(st.phi);
    const sn = Math.sin(st.phi);
    const p = SHAPES.pebble.p(st.phi);
    const dp = SHAPES.pebble.dp(st.phi);
    const h = p - G.x * c - G.y * sn;
    const dh = dp + G.x * sn - G.y * c;
    return { x: st.x - dh, y: h };
  };
  const a = { ...s };
  const b = step({ ...s }, dt);
  const c = step(step({ ...s }, dt), dt);
  const p0 = at(a);
  const p1 = at(b);
  const p2 = at(c);
  const f = floorForces(b);
  close(f.F, (p2.x - 2 * p1.x + p0.x) / (dt * dt), 2e-2, 'F = m ax');
  close(f.N - G_ACC, (p2.y - 2 * p1.y + p0.y) / (dt * dt), 2e-2, 'N - g = m ay');
});
