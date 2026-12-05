import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HULLS, DEPTH } from '../src/hulls.js';
import { makeSection, upright, curveFeatures } from '../src/hydrostatics.js';
import { advance, rollStep, rollPeriod, settled, wrap, G, GYRATION, DAMPING } from '../src/roll.js';

const DEG = Math.PI / 180;
const box = (kg) => makeSection(HULLS.barge.outline, 3, kg);

test('wrap keeps a heel between -180 and 180 degrees', () => {
  assert.equal(wrap(0.5), 0.5);
  assert.ok(Math.abs(wrap(3 * Math.PI / 2) + Math.PI / 2) < 1e-12);
  assert.ok(Math.abs(wrap(-3 * Math.PI / 2) - Math.PI / 2) < 1e-12);
  assert.equal(wrap(Math.PI), Math.PI);
  assert.equal(wrap(-Math.PI), Math.PI);
});

test('small rolls take the period 2 pi k / sqrt(g GM)', () => {
  const s = box(3.5);
  const { gm } = upright(s);
  const expected = rollPeriod(gm);
  assert.ok(Math.abs(expected - (2 * Math.PI * GYRATION) / Math.sqrt(G * gm)) < 1e-12);
  // Time between successive upward crossings of upright, from a 1 degree heel.
  let state = { phi: 1 * DEG, omega: 0 };
  let t = 0;
  const ups = [];
  const dt = 1 / 240;
  while (ups.length < 3 && t < 120) {
    const next = rollStep(s, state, dt);
    if (state.phi < 0 && next.phi >= 0) ups.push(t + dt * (-state.phi / (next.phi - state.phi)));
    state = next;
    t += dt;
  }
  // Damping lengthens the period by 1 / sqrt(1 - zeta^2).
  const omega0 = (2 * Math.PI) / expected;
  const zeta = DAMPING / (2 * omega0);
  const damped = expected / Math.sqrt(1 - zeta ** 2);
  assert.ok(Math.abs(ups[2] - ups[1] - damped) < 0.01, `${ups[2] - ups[1]} vs ${damped}`);
  assert.equal(rollPeriod(-0.2), null);
});

test('a stiff ship let go at 20 degrees comes back upright', () => {
  const s = box(3.5);
  const end = advance(s, { phi: 20 * DEG, omega: 0 }, 300);
  assert.ok(Math.abs(end.phi) < 0.05 * DEG);
  assert.ok(settled(s, end));
});

test('a ship with negative GM settles at its angle of loll, on the side it was heeled', () => {
  const s = box(4.6);
  const { loll } = curveFeatures(s);
  const right = advance(s, { phi: 5 * DEG, omega: 0 }, 400);
  assert.ok(Math.abs(right.phi / DEG - loll) < 0.05);
  const left = advance(s, { phi: -5 * DEG, omega: 0 }, 400);
  assert.ok(Math.abs(left.phi / DEG + loll) < 0.05);
});

test('let go past its vanishing angle, a stiff ship goes over and floats upside down', () => {
  const s = box(3.5);
  const { vanishing } = curveFeatures(s);
  const end = advance(s, { phi: (vanishing + 3) * DEG, omega: 0 }, 400);
  assert.ok(Math.abs(Math.abs(end.phi) - Math.PI) < 0.1 * DEG);
  const back = advance(s, { phi: (vanishing - 3) * DEG, omega: 0 }, 400);
  assert.ok(Math.abs(back.phi) < 0.1 * DEG);
});

test('a ship with G at its deck capsizes from a nudge', () => {
  const s = box(DEPTH);
  const end = advance(s, { phi: 1 * DEG, omega: 0 }, 400);
  assert.ok(Math.abs(Math.abs(end.phi) - Math.PI) < 0.1 * DEG);
});

test('half a roll from 30 degrees swings nearly as far the other way', () => {
  const s = box(3.5);
  let state = { phi: 30 * DEG, omega: 0 };
  let minPhi = Infinity;
  for (let i = 0; i < 2400; i++) {
    state = rollStep(s, state, 1 / 240);
    minPhi = Math.min(minPhi, state.phi);
  }
  // With damping the far swing falls short of -30 degrees, but not by much in
  // half a roll.
  assert.ok(minPhi > -30 * DEG && minPhi < -20 * DEG);
});

test('a ship let go just off an unsteady upright balance is not at rest', () => {
  // GM is -0.022 m: almost no pull at half a degree, but the ship lolls at 7.2 degrees.
  const s = box(4.3);
  const start = { phi: 0.5 * DEG, omega: 0 };
  assert.equal(settled(s, start), false);
  const { loll } = curveFeatures(s);
  const end = advance(s, start, 600);
  assert.ok(Math.abs(end.phi / DEG - loll) < 0.05, `${end.phi / DEG} vs ${loll}`);
  assert.ok(settled(s, end));
});
