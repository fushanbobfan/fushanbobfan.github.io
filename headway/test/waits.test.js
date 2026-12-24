import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waitFromGaps, waitSummary, stopRecord, journey, SPAN } from '../src/waits.js';
import { newSim, advance } from '../src/route.js';
import { DOORS } from '../src/timetable.js';

const usual = { buses: 4, perMinute: 1.2, board: 5 };

test('even gaps give half a gap; a pair and a blank give nearly a whole one', () => {
  assert.equal(waitFromGaps([600, 600, 600]), 300);
  assert.equal(waitFromGaps([0, 1200]), 600);
  assert.equal(waitFromGaps([]), 0);
  // Counted moment by moment for gaps of 2, 5 and 11 minutes.
  const gaps = [120, 300, 660];
  let sum = 0;
  let n = 0;
  for (const g of gaps) for (let t = 0.5; t < g; t++, n++) sum += g - t;
  assert.ok(Math.abs(waitFromGaps(gaps) - sum / n) < 1e-9);
});

test('there is no summary until the buses have made enough calls', () => {
  const sim = newSim(usual);
  assert.equal(waitSummary(sim), null);
  advance(sim, 1800);
  assert.ok(waitSummary(sim));
});

test('evenly spaced buses give a wait close to the fair one', () => {
  const sim = advance(newSim({ ...usual, clockwork: true }), 3 * 3600);
  const w = waitSummary(sim);
  assert.ok(Math.abs(w.fromGaps - w.fair) < 1e-6);
  assert.ok(Math.abs(w.longest - 0.25) < 0.01);
  // Not equal: people wait for the doors and the queue as well, but whoever
  // comes while a bus is taking people on hardly waits at all.
  assert.ok(Math.abs(w.measured / w.fair - 1) < 0.15, `${w.measured} ${w.fair}`);
});

test('bunched buses are as many as before but the wait is far longer, as the gaps predict', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = advance(newSim({ ...usual, seed }), 6 * 3600);
    const w = waitSummary(sim);
    assert.ok(Math.abs(w.meanGap / sim.plan.gap - 1) < 0.15, `${seed}: ${w.meanGap}`);
    assert.ok(w.measured > 1.8 * w.fair, `${seed}: ${w.measured} ${w.fair}`);
    assert.ok(Math.abs(w.measured / w.fromGaps - 1) < 0.15, `${seed}: ${w.measured} ${w.fromGaps}`);
    assert.ok(w.longest > 0.6, `${seed}: ${w.longest}`);
  }
});

test('the record of a stop has its own calls and people, each waiting for a call', () => {
  const sim = advance(newSim({ ...usual, seed: 3 }), 4 * 3600);
  const { calls, people } = stopRecord(sim, 5);
  assert.ok(calls.length > 8 && people.length > 100);
  assert.ok(calls.every((c) => c.t > sim.time - SPAN));
  for (const p of people) {
    // Nobody gets on before the doors of the next call have opened, unless
    // they came while a bus was already taking people on.
    const call = calls.find((c) => c.t >= p.came);
    if (call && p.wait > 200) assert.ok(p.came + p.wait >= call.t + DOORS - 1e-6);
  }
});

test('a journey is the last hour of waits and rides, each ride as long as its stops need', () => {
  const sim = newSim({ ...usual, clockwork: true });
  assert.equal(journey(sim), null);
  advance(sim, 3 * 3600);
  const { wait, ride } = journey(sim);
  // A ride of n stops is n legs of driving and n - 1 calls at least.
  const leg = sim.plan.lap / 12;
  assert.ok(ride > 3 * leg - 60 && ride < 4 * leg + 60, `${ride / leg}`);
  assert.ok(Math.abs(wait / (sim.plan.gap / 2) - 1) < 0.15);
});

test('people wait along the slope: until the next bus if the stop was empty, hardly at all if one stood there', () => {
  const sim = advance(newSim({ ...usual, seed: 7 }), 5 * 3600);
  for (let s = 0; s < 12; s++) {
    const { calls, people } = stopRecord(sim, s);
    for (const c of calls) assert.ok(c.empty <= c.t && c.empty >= c.t - c.gap);
    for (const { came, wait } of people) {
      const call = calls.find((c) => c.t >= came);
      if (!call || !calls.some((c) => c.t < came)) continue;
      if (came > call.empty) assert.ok(wait >= call.t - came + DOORS - 1e-6);
    }
  }
});
