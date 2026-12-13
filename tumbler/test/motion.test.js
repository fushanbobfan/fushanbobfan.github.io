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
  assert.equal(atRest(m, t.eq), null);
  let n = 0;
  while (!atRest(m, t.eq) && n++ < 2000) advance(m, 0.02, 1.5);
  assert.ok(n < 2000, 'settled');
  close(thetaOfMotion(m), 0, 0.01, 'upright');
  close(reach(m), t.eq.rests.find((r) => r.stable).height, 1e-6, 'no energy to spare');
});

test('a toy is only called at rest beside the rest it has settled into', () => {
  const t = toy('pebble', { x: 0.02, y: -0.01 }, 0.25, 'solid');
  const m = startMotion(t, 0);
  let found = null;
  for (let n = 0; n < 3000 && !found; n++) {
    advance(m, 0.02, 0.6);
    found = atRest(m, t.eq);
  }
  assert.ok(found, 'settled');
  const off = Math.abs(Math.atan2(Math.sin(found.theta - thetaOfMotion(m)), Math.cos(found.theta - thetaOfMotion(m))));
  assert.ok(off < 0.0175, `${off}`);
  assert.equal(found.stable, true);
});

test('a disc weighted at its centre is at rest as soon as it stops turning', () => {
  const t = toy('disc', { x: 0, y: 0 }, 0.3);
  assert.equal(t.eq.neutral, true);
  const m = startMotion(t, 0.4);
  const at = atRest(m, t.eq);
  close(at.theta, 0.4, 1e-12, 'where it is');
  push(m, 2);
  assert.equal(atRest(m, t.eq), null);
  for (let n = 0; n < 1000 && !atRest(m, t.eq); n++) advance(m, 0.02, 1.5);
  assert.ok(atRest(m, t.eq), 'rolled to a stop');
});

test('a push that reverses the toy is not timed as a swing', () => {
  const t = toy('egg', { x: 0, y: -0.05 }, 0.6);
  const rest = t.eq.rests.find((r) => r.stable);
  const m = startMotion(t, rest.theta + 0.2);
  advance(m, 0.02, 0);
  push(m, 3);
  for (let i = 0; i < 200; i++) advance(m, 0.02, 0);
  const swings = m.turns.slice(1).map((x, i) => x - m.turns[i]);
  assert.ok(swings.length >= 3);
  for (const s of swings) close(s, swings[swings.length - 1], 0.01, 'every swing the same');
});
