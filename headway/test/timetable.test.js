import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  STOPS, DRIVE, DOORS, MOST_PER_STOP, feedback, timetable, growthPerStop, stopsToDouble,
} from '../src/timetable.js';

const usual = { buses: 4, perMinute: 1.2, board: 5 };

test('a lap is the driving, the doors and the boarding of the people one gap brings', () => {
  const { lap, gap, riders, overloaded } = timetable(usual);
  assert.equal(overloaded, false);
  assert.ok(Math.abs(gap * 4 - lap) < 1e-9);
  assert.ok(Math.abs(riders - 0.02 * gap) < 1e-9);
  assert.ok(Math.abs(lap - STOPS * (DRIVE + DOORS + 5 * riders)) < 1e-9);
});

test('the clockwork timetable has whole people at each stop and still adds up', () => {
  for (const buses of [2, 3, 4, 5, 6]) {
    for (const perMinute of [0.4, 0.9, 1.2]) {
      for (const board of [1, 3, 6]) {
        const p = timetable({ buses, perMinute, board, clockwork: true });
        if (p.overloaded) continue;
        assert.equal(p.riders, Math.round(p.riders));
        assert.ok(p.drive > 60 && p.drive < 400, `${p.drive}`);
        assert.ok(Math.abs(p.lap - STOPS * (p.drive + DOORS + p.riders * board)) < 1e-9);
        assert.ok(Math.abs(p.riders - (perMinute / 60) * p.gap) < 1e-9);
      }
    }
  }
});

test('too many people for the buses is reported, with every bus full', () => {
  const p = timetable({ buses: 2, perMinute: 2.4, board: 6 });
  assert.equal(p.overloaded, true);
  assert.equal(p.riders, MOST_PER_STOP);
  assert.ok(Number.isFinite(p.lap));
});

test('a delay grows by one over one minus the feedback', () => {
  assert.ok(Math.abs(feedback(usual) - 0.1) < 1e-12);
  assert.ok(Math.abs(growthPerStop(usual) - 1 / 0.9) < 1e-12);
  assert.ok(Math.abs(growthPerStop(usual) ** stopsToDouble(usual) - 2) < 1e-9);
});
