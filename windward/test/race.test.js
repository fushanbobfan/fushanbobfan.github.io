import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRAFTS, DEG, bestVmg, noGoEdge, polar } from '../src/sail.js';
import { fleet, legs, positionAt, race } from '../src/race.js';

const close = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} vs ${b}`);

test('two legs zigzag to a mark straight upwind or straight downwind', () => {
  const up = legs(45, 1000);
  close(up[0].dx + up[1].dx, 0, 1e-9, 'back on the wind line');
  close(up[0].dy + up[1].dy, 1000, 1e-9, 'at the mark');
  close(up[0].length, 500 * Math.SQRT2, 1e-9, 'leg length');
  assert.equal(up[0].heading, 45);
  assert.equal(up[1].heading, -45);
  const down = legs(150, 1000, false);
  close(down[0].dy + down[1].dy, -1000, 1e-9, 'downwind mark');
  close(down[0].dx, 500 * Math.tan(30 * DEG), 1e-9, 'across on a downwind leg');
});

test('a race takes its distance over its progress straight to the mark', () => {
  const r = race(45, 5, CRAFTS.dinghy, 1000);
  assert.ok(r.speed > 0);
  close(r.time, 1000 / r.vmg, 1e-6, 'time = distance / vmg');
  close(r.vmg, r.speed * Math.cos(45 * DEG), 1e-12);
  const down = race(140, 5, CRAFTS.iceboat, 1000, false);
  close(down.time, 1000 / down.vmg, 1e-6, 'downwind too');
  assert.equal(race(10, 5, CRAFTS.dinghy, 1000).time, Infinity);
});

test('a racing boat follows its legs and waits at the mark', () => {
  const r = race(50, 5, CRAFTS.keelboat, 800);
  const p0 = positionAt(r, 0);
  assert.deepEqual([p0.x, p0.y, p0.leg], [0, 0, 0]);
  const half = positionAt(r, r.time / 2);
  close(half.x, r.path[0].dx, 1e-6, 'tacks halfway');
  close(half.y, 400, 1e-6);
  const quarter = positionAt(r, r.time * 0.75);
  assert.equal(quarter.leg, 1);
  assert.ok(quarter.x > 0 && quarter.x < r.path[0].dx);
  const home = positionAt(r, r.time);
  assert.equal(home.done, true, 'home at the finishing time');
  close(home.y, 800, 1e-6);
  const before = positionAt(r, r.time * 0.999);
  assert.equal(before.done, false);
  const end = positionAt(r, r.time * 2);
  assert.equal(end.done, true);
  close(end.x, 0, 1e-6);
  close(end.y, 800, 1e-6);
  const stuck = positionAt(race(5, 5, CRAFTS.keelboat, 800), 100);
  assert.deepEqual([stuck.x, stuck.y, stuck.done], [0, 0, false]);
});

test('the boat at the best angle wins the race upwind and down', () => {
  for (const craft of Object.values(CRAFTS)) {
    const W = 6;
    const p = polar(W, craft, 2);
    const noGo = noGoEdge(p, W, craft);
    const { up, down } = bestVmg(p);
    for (const [best, upwind] of [[up.deg, true], [down.deg, false]]) {
      const boats = fleet(best, noGo, upwind).map((b) => race(b.deg, W, craft, 1000, upwind));
      const times = boats.map((b) => b.time);
      if (boats[0].deg !== boats[1].deg) assert.ok(times[1] <= times[0] * 1.001, `${craft.name} ${upwind ? 'up' : 'down'}: ${times}`);
      if (boats[2].deg !== boats[1].deg) assert.ok(times[1] <= times[2] * 1.001, `${craft.name} ${upwind ? 'up' : 'down'}: ${times}`);
    }
  }
});

test('the fleet stays on headings that can be sailed', () => {
  assert.deepEqual(fleet(40, 35).map((b) => b.deg), [35, 40, 55]);
  assert.deepEqual(fleet(80, 30).map((b) => b.deg), [70, 80, 85]);
  assert.deepEqual(fleet(170, 30, false).map((b) => b.deg), [180, 170, 150]);
  assert.deepEqual(fleet(100, 30, false).map((b) => b.deg), [115, 100, 95]);
  assert.deepEqual(fleet(null, 30), []);
  assert.deepEqual(fleet(46, 26).map((b) => b.name), ['pinching', 'best angle', 'sailing free']);
});

test('a boat square to the wind never reaches a mark up or down wind', () => {
  for (const [deg, upwind] of [[90, true], [90, false], [100, true], [80, false]]) {
    const r = race(deg, 5, CRAFTS.iceboat, 1000, upwind);
    assert.equal(r.time, Infinity, `${deg}° ${upwind ? 'up' : 'down'}`);
    assert.equal(r.vmg, 0);
    const p = positionAt(r, 1e6);
    assert.deepEqual([p.x, p.y, p.done], [0, 0, false]);
  }
});
