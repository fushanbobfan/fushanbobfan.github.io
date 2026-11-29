import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpring, continuum } from '../src/spring.js';
import { createRun } from '../src/run.js';

test('simulated time follows the clock at any frame rate', () => {
  const sp = makeSpring();
  for (const fps of [30, 60, 144]) {
    const run = createRun(sp, 10);
    const frames = Math.round(fps * 0.3);
    for (let i = 0; i < frames; i++) run.advance(1 / fps);
    assert.ok(Math.abs(run.state.t + run.pending - frames / fps) < 1e-9, `${fps} fps`);
    assert.ok(run.pending < run.h);
  }
});

test('a run stops when the bottom reaches the floor, close to the continuum landing time', () => {
  const sp = makeSpring({ coils: 120 });
  const c = continuum(sp);
  const floor = c.length + 0.5;
  const run = createRun(sp, floor);
  let samples = 0;
  for (let i = 0; i < 400 && !run.landed; i++) run.advance(1 / 60, () => samples++);
  assert.ok(run.landed);
  assert.ok(samples > 10);
  const v = 9.81 * c.collapse;
  const landing = c.collapse + (-v + Math.sqrt(v * v + 2 * 9.81 * 0.5)) / 9.81;
  assert.ok(Math.abs(run.state.t - landing) < 0.005, `${run.state.t} vs ${landing}`);
  const t = run.state.t;
  run.advance(1);
  assert.equal(run.state.t, t, 'a landed run does not move');
});

test('the ball falls freely and the centre of mass keeps pace with it', () => {
  const sp = makeSpring();
  const run = createRun(sp, 10);
  const c0 = run.centre();
  run.advance(0.4);
  const t = run.state.t;
  assert.ok(Math.abs(run.ball() - (9.81 * t * t) / 2) < 1e-12);
  assert.ok(Math.abs(run.centre() - c0 - run.ball()) < 0.002);
});
