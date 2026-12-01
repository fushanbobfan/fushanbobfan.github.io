import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK, eigenvalues } from '../src/bike.js';
import { ride, startRide, step } from '../src/ride.js';

const deg = (r) => (r * 180) / Math.PI;

test('at 5 m/s a push dies away and the bike rolls on upright', () => {
  const states = ride(BENCHMARK, 5, 0.5, 20);
  const last = states.at(-1);
  assert.equal(last.fallen, false);
  assert.ok(Math.abs(deg(last.phi)) < 0.05, `lean ${deg(last.phi)}`);
  assert.ok(Math.abs(deg(last.delta)) < 0.05);
});

test('a bike falling to its right steers right, into the fall', () => {
  // Positive lean rate leans the bike to the right in the benchmark's axes,
  // and a positive steer turns the front wheel to the right.
  const states = ride(BENCHMARK, 5, 0.5, 0.3);
  assert.ok(states.at(-1).phi > 0);
  assert.ok(states.at(-1).delta > 0, 'steers the way it leans');
});

test('standing still it falls, at the rate of the largest eigenvalue', () => {
  const states = ride(BENCHMARK, 0, 1e-4, 10);
  assert.equal(states.at(-1).fallen, true);
  // Once the fastest mode dominates, the steer grows like exp(5.53 t).
  const i = states.findIndex((s) => s.t >= 1.5);
  const j = states.findIndex((s) => s.t >= 2);
  const rate = Math.log(states[j].delta / states[i].delta) / (states[j].t - states[i].t);
  assert.ok(Math.abs(rate - 5.5309) < 0.1, `rate ${rate}`);
});

test('at 4 m/s the bike weaves: the lean changes sign and grows', () => {
  const states = ride(BENCHMARK, 4, 0.05, 30);
  const signs = states.slice(1).filter((s, i) => Math.sign(s.phi) !== Math.sign(states[i].phi)).length;
  assert.ok(signs >= 2, `sign changes ${signs}`);
  assert.equal(states.at(-1).fallen, true);
});

test('with the handlebars locked it falls at any speed', () => {
  for (const v of [0, 5, 10]) {
    assert.equal(ride(BENCHMARK, v, 0.05, 10, 0.005, true).at(-1).fallen, true, `v=${v}`);
  }
});

test('a lean that decays matches the slowest eigenvalue', () => {
  const v = 5;
  const slow = eigenvalues(BENCHMARK, v)[3].re; // the real, slowest mode
  const states = ride(BENCHMARK, v, 0.5, 30);
  const a = states.find((s) => s.t >= 20);
  const b = states.find((s) => s.t >= 25);
  const rate = Math.log(Math.abs(b.phi / a.phi)) / (b.t - a.t);
  assert.ok(Math.abs(rate - slow) < 1e-3, `${rate} vs ${slow}`);
});

test('steering into the fall turns the heading and moves the bike sideways', () => {
  const s = ride(BENCHMARK, 5, 0.5, 5).at(-1);
  assert.ok(s.psi > 0, 'heading turned right');
  assert.ok(s.y > 0);
  assert.ok(s.x > 23 && s.x < 25, 'still nearly 25 m down the road');
});

test('a free front wheel that swings past 60 degrees counts as a fall', () => {
  const states = ride(BENCHMARK, 0, 1e-4, 10);
  assert.ok(Math.abs(states.at(-1).delta) > Math.PI / 3);
  assert.ok(states.every((s) => Math.abs(s.delta) < Math.PI / 3 + 0.2));
});

test('a fallen bike stays fallen', () => {
  const s = { ...startRide(0), phi: 1, fallen: true };
  assert.equal(step(BENCHMARK, 5, s, 0.01), s);
});

test('the integrator converges at fourth order', () => {
  // Halving the step should shrink the error about 16 times for RK4, and
  // only about 2 times for a first-order method. At these steps the ratio is
  // still settling towards 16 from above (about 23).
  const at = (dt) => ride(BENCHMARK, 4.5, 0.3, 2, dt).at(-1).phi;
  const exact = at(0.0005);
  const e1 = Math.abs(at(0.02) - exact);
  const e2 = Math.abs(at(0.01) - exact);
  const order = Math.log2(e1 / e2);
  assert.ok(order > 3.5 && order < 5, `order ${order}`);
});

test('steering turns the heading through the trail even at walking pace', () => {
  // At v = 0 the heading follows the steer alone: psi = c cos(lambda) delta / w.
  const states = ride(BENCHMARK, 0, 0.01, 1);
  const k = (BENCHMARK.trail * Math.cos(BENCHMARK.steerTilt)) / BENCHMARK.wheelbase;
  for (const s of states.filter((_, i) => i % 40 === 0)) {
    assert.ok(Math.abs(s.psi - k * s.delta) < 1e-9 + 1e-6 * Math.abs(s.delta), `t=${s.t}`);
  }
  assert.ok(Math.abs(states.at(-1).psi) > 1e-4, 'the heading did change');
});
