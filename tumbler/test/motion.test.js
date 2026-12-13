import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES } from '../src/shapes.js';
import { bodyOf, massOf } from '../src/mass.js';
import { equilibria } from '../src/rest.js';
import { rockingPeriod } from '../src/roll.js';
import { startMotion, push, advance, lastSwing, thetaOfMotion, reach, atRest, DT } from '../src/motion.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

function toy(shape, ballast, share, kind = 'shell') {
  const s = SHAPES[shape];
  const { G, k2 } = massOf(bodyOf(s, kind), ballast, share);
  return { s, G, k2, eq: equilibria(s, G) };
}

test('time advances in whole steps, and a stalled frame is capped', () => {
  const m = startMotion(toy('egg', { x: 0, y: -0.05 }, 0.6), 0.5);
  advance(m, 0.0105, 0);
  close(m.roll.t, 10 * DT, 1e-12, 'ten steps');
  advance(m, 5, 0);
  close(m.roll.t, 10 * DT + 0.05, 1e-9, 'capped at 50 ms');
});

test('the timed swing of small rocks matches the rocking period', () => {
  const t = toy('egg', { x: 0, y: -0.05 }, 0.6);
  const rest = t.eq.rests.find((r) => r.stable);
  const m = startMotion(t, rest.theta + 0.02);
  for (let i = 0; i < 200; i++) advance(m, 0.02, 0);
  close(lastSwing(m), rockingPeriod(t.s, t.G, t.k2, rest.phi), 2e-3, 'swing');
});

test('a run records the weakest push from the floor and the grip it needs', () => {
  const m = startMotion(toy('egg', { x: 0, y: -0.05 }, 0.6), 1.5);
  for (let i = 0; i < 50; i++) advance(m, 0.02, 0);
  assert.ok(m.minN > 0 && m.minN < 1, `${m.minN}`);
  assert.ok(m.maxGrip > 0 && m.maxGrip < 2, `${m.maxGrip}`);
});

test('a hard spin on a toy weighted at the edge would lift it off the floor', () => {
  const m = startMotion(toy('disc', { x: 0, y: -0.055 }, 0.9), 0, 100);
  for (let i = 0; i < 20; i++) advance(m, 0.02, 0);
  assert.ok(m.minN < 0, `${m.minN}`);
});

test('pushing adds spin in the roll angle and restarts the swing timing', () => {
  const m = startMotion(toy('egg', { x: 0, y: -0.05 }, 0.6), 0);
  push(m, 3);
  assert.equal(m.roll.dphi, -3);
  advance(m, 0.02, 0);
  assert.ok(thetaOfMotion(m) > 0, 'turned counterclockwise');
  assert.deepEqual(m.turns, []);
});

test('with resistance it comes to rest, and is not called at rest while moving', () => {
  const t = toy('ellipse', { x: 0, y: 0 }, 0, 'solid');
  const m = startMotion(t, 0.6);
  assert.equal(atRest(m, t.eq.rests), false);
  let n = 0;
  while (!atRest(m, t.eq.rests) && n++ < 2000) advance(m, 0.02, 1.5);
  assert.ok(n < 2000, 'settled');
  close(thetaOfMotion(m), 0, 0.01, 'upright');
  close(reach(m), t.eq.rests.find((r) => r.stable).height, 1e-6, 'no energy to spare');
});
