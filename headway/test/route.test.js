import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSim, advance, position, waitingAt, delay, bunches, setRule } from '../src/route.js';
import { STOPS, CAPACITY, DOORS, growthPerStop } from '../src/timetable.js';

const usual = { buses: 4, perMinute: 1.2, board: 5 };
const gapsOf = (sim) => sim.arrivals.map((a) => a.gap);

test('with clockwork passengers and even spacing the buses stay even for ten hours', () => {
  let checked = 0;
  for (const buses of [2, 3, 4, 5, 6]) {
    for (let tenths = 5; tenths <= 20; tenths += 1) {
      for (const board of [1, 3, 5, 5.5, 6]) {
        const sim = newSim({ buses, perMinute: tenths / 10, board, clockwork: true });
        if (sim.plan.overloaded) continue;
        advance(sim, 36000);
        for (const g of gapsOf(sim)) {
          assert.ok(Math.abs(g - sim.plan.gap) < 1e-6, `${buses} ${tenths} ${board}: ${g} ${sim.plan.gap}`);
        }
        checked++;
      }
    }
  }
  assert.ok(checked > 200, `${checked}`);
});

test('one delay grows at the predicted rate, with nothing random in it', () => {
  const settings = { buses: 3, perMinute: 0.6, board: 10, clockwork: true };
  const sim = newSim(settings);
  const late = newSim(settings);
  assert.equal(sim.plan.overloaded, false);
  // Once it is on the road, so that it is late for the next stop only.
  advance(sim, 10);
  advance(late, 10);
  delay(late, 1, 300);
  advance(sim, 4000);
  advance(late, 4000);
  const calls = (s) => s.arrivals.filter((a) => a.bus === 1).map((a) => a.t);
  const onTime = calls(sim);
  const lateness = calls(late).slice(0, 7).map((t, i) => t - onTime[i]);
  assert.ok(Math.abs(lateness[0] - 300) < 1e-6, `${lateness}`);
  // People come whole, so each stop can round the growth by one boarding.
  for (let i = 1; i < 7; i++) {
    const expected = lateness[i - 1] * growthPerStop(settings);
    assert.ok(Math.abs(lateness[i] - expected) <= 12, `${i}: ${lateness[i]} ${expected}`);
  }
  assert.ok(Math.abs(lateness[6] / 300 - growthPerStop(settings) ** 6) < 0.1, `${lateness}`);
});

test('random passengers alone pull evenly spaced buses into bunches', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const sim = newSim({ ...usual, seed });
    advance(sim, 600);
    assert.deepEqual(bunches(sim), [], `seed ${seed}`);
    advance(sim, 4 * 3600);
    assert.ok(bunches(sim).length > 0, `seed ${seed}`);
  }
});

test('the result does not depend on how time is cut up', () => {
  const a = newSim({ ...usual, seed: 4 });
  const b = newSim({ ...usual, seed: 4 });
  advance(a, 5000);
  for (let i = 0; i < 4000; i++) advance(b, 1.25);
  assert.deepEqual(a.boardings, b.boardings);
  assert.deepEqual(a.arrivals, b.arrivals);
});

test('nobody boards before turning up, boards twice or is lost', () => {
  const sim = newSim({ ...usual, seed: 9 });
  advance(sim, 9000);
  assert.ok(sim.boardings.every((r) => r.wait >= 0));
  for (let s = 0; s < STOPS; s++) {
    const own = sim.boardings.filter((r) => r.stop === s).map((r) => r.t - r.wait);
    assert.deepEqual(own, [...own].sort((x, y) => x - y));
    assert.equal(new Set(own).size, own.length);
    const left = waitingAt(sim, s);
    const twin = newSim({ ...usual, seed: 9 });
    const first = twin.stops[s];
    let came = 0;
    for (let r = first.next; r.at <= 9000; r = first.rider()) came++;
    assert.equal(own.length + left, came, `stop ${s}`);
  }
});

test('no bus carries more than it holds, and a full one leaves people behind', () => {
  const sim = newSim({ buses: 2, perMinute: 2.4, board: 4, seed: 2 });
  let most = 0;
  for (let i = 0; i < 900; i++) {
    advance(sim, 10);
    for (const bus of sim.buses) most = Math.max(most, bus.aboard.length);
  }
  assert.equal(most, CAPACITY);
  assert.ok(Array.from({ length: STOPS }, (_, s) => waitingAt(sim, s)).some((n) => n > 60));
});

test('positions only move forward, hold during a delay and match the trail', () => {
  const sim = newSim({ ...usual, seed: 3 });
  const before = sim.buses.map((b) => position(sim, b));
  let id = -1;
  let held = null;
  for (let i = 0; i < 2000; i++) {
    advance(sim, 3);
    if (id < 0 && i > 50) {
      const bus = sim.buses.find((b) => b.state === 'driving' && position(sim, b) % 1 > 0.3 && position(sim, b) % 1 < 0.6);
      if (bus) {
        id = bus.id;
        held = { x: position(sim, bus), t: sim.time };
        delay(sim, id, 60);
        delay(sim, id, 30);
      }
    }
    sim.buses.forEach((b, j) => {
      const x = position(sim, b);
      assert.ok(x >= before[j] - 1e-9 && x - before[j] < 0.05, `${x - before[j]}`);
      before[j] = x;
    });
    if (held && sim.time <= held.t + 90) assert.equal(position(sim, sim.buses[id]), held.x);
  }
  assert.ok(held);
  for (const bus of sim.buses) {
    bus.trail.forEach((p, i) => {
      if (i) assert.ok(p.t >= bus.trail[i - 1].t && p.x >= bus.trail[i - 1].x - 1e-9);
    });
  }
  const rest = sim.buses[id].trail.filter((p) => Math.abs(p.x - held.x) < 1e-9);
  assert.equal(rest.length, 2);
  assert.ok(Math.abs(rest[1].t - rest[0].t - 90) < 1e-9);
});

test('each bus gives every stop at least the time its doors need', () => {
  const sim = newSim({ ...usual, seed: 5 });
  advance(sim, 6000);
  for (const bus of sim.buses) {
    for (let i = 1; i < bus.trail.length; i++) {
      const [a, b] = [bus.trail[i - 1], bus.trail[i]];
      if (a.x === b.x && a.t > 0) assert.ok(b.t - a.t >= DOORS - 1e-9);
    }
  }
});

test('bunches are found across the end of the loop, leader first', () => {
  const at = (...xs) => ({
    time: 0,
    plan: { drive: 100 },
    buses: xs.map((x, id) => ({ id, state: 'driving', at: Math.floor(x) + 1, left: -(x % 1) * 100, stalls: [] })),
  });
  assert.deepEqual(bunches(at(0.2, 11.8, 5, 8)), [[0, 1]]);
  assert.deepEqual(bunches(at(3, 3.5, 4.1, 9)), [[2, 1, 0]]);
  assert.deepEqual(bunches(at(0, 3, 6, 9)), []);
  assert.deepEqual(bunches(at(12.1, 24.3)), [[1, 0]]);
});

const average = (list) => list.reduce((s, v) => s + v, 0) / list.length;

test('under the rule no bus leaves a control stop too soon after the one before', () => {
  for (const controls of [1, 4, 12]) {
    const sim = newSim({ ...usual, seed: 6, share: 0.9, controls });
    const left = Array(STOPS).fill(null);
    let checked = 0;
    let free = 0;
    for (let i = 0; i < 7200; i++) {
      const before = sim.buses.map((b) => b.at);
      advance(sim, 2);
      sim.buses.forEach((b, j) => {
        if (b.at === before[j]) return;
        const s = before[j] % STOPS;
        if (left[s] !== null) {
          const gap = b.left - left[s];
          if (s % (12 / controls) === 0) {
            assert.ok(gap >= 0.9 * sim.plan.gap - 1e-6, `${controls} ${s} ${gap}`);
            checked++;
          } else if (gap < 0.9 * sim.plan.gap) free++;
        }
        left[s] = b.left;
      });
    }
    assert.ok(checked > 15);
    if (controls < 12) assert.ok(free > 0);
    assert.ok(sim.holds.length && sim.holds.every((h) => h.time > 0));
  }
});

test('holding keeps the buses apart and cuts waits by more than it adds to rides', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const alone = advance(newSim({ ...usual, seed }), 5 * 3600);
    const ruled = advance(newSim({ ...usual, seed, share: 1, controls: 4 }), 5 * 3600);
    const wait = (s) => average(s.boardings.filter((b) => b.t > 3 * 3600).map((b) => b.wait));
    const ride = (s) => average(s.rides.filter((b) => b.t > 3 * 3600).map((b) => b.time));
    assert.deepEqual(bunches(ruled), []);
    assert.ok(wait(ruled) < 0.6 * wait(alone), `${seed}: ${wait(ruled)} ${wait(alone)}`);
    assert.ok(wait(ruled) + ride(ruled) < wait(alone) + ride(alone));
  }
});

test('a rule brought in late pulls a bunch apart, and dropping it frees a held bus', () => {
  const sim = advance(newSim({ ...usual, seed: 1 }), 4 * 3600);
  assert.ok(bunches(sim).length);
  setRule(sim, { share: 1, controls: 12 });
  let held = null;
  for (let i = 0; i < 2000 && !held; i++) {
    advance(sim, 2);
    held = sim.buses.find((b) => b.state === 'held');
  }
  assert.ok(held);
  advance(sim, 2 * 3600);
  assert.deepEqual(bunches(sim), []);
  held = null;
  for (let i = 0; i < 4000 && !held; i++) {
    advance(sim, 2);
    held = sim.buses.find((b) => b.state === 'held');
  }
  setRule(sim, { share: 0, controls: 12 });
  advance(sim, 0.001);
  assert.notEqual(held.state, 'held');
});

test('people who turn up while a bus is held get on it', () => {
  const sim = newSim({ ...usual, seed: 2, share: 1, controls: 12 });
  let seen = 0;
  for (let i = 0; i < 6000; i++) {
    advance(sim, 2);
    for (const bus of sim.buses) {
      if (bus.state === 'held' && bus.aboard.length < CAPACITY) {
        seen++;
        assert.equal(waitingAt(sim, bus.at % STOPS), 0);
      }
    }
  }
  assert.ok(seen > 20);
});

test('holding one bus up for a minute breaks a clockwork service at any demand', () => {
  for (const buses of [2, 4, 6]) {
    for (const perMinute of [0.5, 0.9, 1.4]) {
      for (const board of [1, 5]) {
        const sim = newSim({ buses, perMinute, board, clockwork: true });
        if (sim.plan.overloaded) continue;
        delay(sim, 0, 60);
        let together = false;
        for (let i = 0; i < 600 && !together; i++) together = bunches(advance(sim, 600)).length > 0;
        assert.ok(together, `${buses} ${perMinute} ${board}`);
      }
    }
  }
});

test('a bus kept at its first stop takes on the people who turn up there', () => {
  const sim = newSim({ ...usual, clockwork: true });
  for (let i = 0; i < 5; i++) delay(sim, 0, 60);
  while (sim.buses[0].state !== 'driving') advance(sim, 1);
  assert.equal(waitingAt(sim, 0), 0);
  assert.ok(sim.boardings.some((b) => b.stop === 0 && b.bus === 0));
});

test('holding up a bus the rule already holds costs it the whole minute, whatever becomes of the rule', () => {
  let checked = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const start = () => {
      const sim = newSim({ ...usual, seed, share: 1, controls: 4 });
      while (!sim.buses.some((b) => b.state === 'held')) advance(sim, 5);
      return sim;
    };
    const leaving = (sim, id) => {
      while (sim.buses[id].state !== 'driving') advance(sim, 0.5);
      return sim.buses[id].left;
    };
    const plain = start();
    const { id } = plain.buses.find((b) => b.state === 'held');
    const now = plain.time;
    const kept = start();
    delay(kept, id, 60);
    assert.ok(Math.abs(leaving(kept, id) - leaving(plain, id) - 60) < 8, `seed ${seed}`);
    const dropped = start();
    delay(dropped, id, 60);
    setRule(dropped, { share: 0, controls: STOPS });
    const stayed = leaving(dropped, id) - now;
    assert.ok(stayed >= 60 - 1e-6 && stayed < 80, `seed ${seed}: ${stayed}`);
    checked++;
  }
  assert.equal(checked, 30);
});
