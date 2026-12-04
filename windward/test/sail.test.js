import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CRAFTS, DEG, MIN_SHEET, apparentWind, bestTrim, bestVmg, boatSpeed, forces, noGoEdge, polar,
  resistance, sailCoefficients, trimRange,
} from '../src/sail.js';

const close = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b}`);

test('below the stall the sail is a wing, past it a flat plate', () => {
  const c = CRAFTS.dinghy;
  const slope = (2 * Math.PI) / (1 + 2 / c.aspect);
  const low = sailCoefficients(5 * DEG, c);
  close(low.cl, slope * 5 * DEG, 1e-3, 'lift at 5°');
  close(low.cd, c.cd0 + low.cl ** 2 / (Math.PI * 0.9 * c.aspect), 1e-3, 'drag at 5°');
  const square = sailCoefficients(90 * DEG, c);
  close(square.cl, 0, 1e-9, 'no lift square to the wind');
  close(square.cd, c.cd0 + 2, 1e-9, 'flat-plate drag square to the wind');
  // Lift peaks near the stall and falls past it.
  const at = (d) => sailCoefficients(d * DEG, c).cl;
  assert.ok(at(16) > at(10) && at(16) > at(26), 'lift should peak near the stall');
});

test('the apparent wind adds the headwind of the boat to the true wind', () => {
  const still = apparentWind(0, 60 * DEG, 5);
  close(still.speed, 5, 1e-12, 'still boat');
  close(still.angle, 60 * DEG, 1e-12, 'still boat angle');
  const beam = apparentWind(5, 90 * DEG, 5);
  close(beam.speed, 5 * Math.SQRT2, 1e-12, 'beam reach at wind speed');
  close(beam.angle, 45 * DEG, 1e-12, 'wind moves forward to 45°');
  const run = apparentWind(3, Math.PI, 5);
  close(run.speed, 2, 1e-12, 'running away from the wind');
  close(run.angle, Math.PI, 1e-12, 'still from astern');
});

test('the sail can only be trimmed when the wind is aft of the closest sheeting', () => {
  assert.equal(trimRange(MIN_SHEET - 0.01), null);
  assert.deepEqual(trimRange(30 * DEG).map((x) => Math.round(x / DEG)), [0, 20]);
  assert.deepEqual(trimRange(Math.PI).map((x) => Math.round(x / DEG)), [90, 90]);
  assert.deepEqual(trimRange(8 * DEG, 4 * DEG).map((x) => Math.round(x / DEG)), [0, 4]);
});

test('side force costs keel drag that falls with speed; runners pay a fixed angle', () => {
  const k = CRAFTS.keelboat;
  close(resistance(2, 0, k), k.hull * 4 * (1 + (2 / k.hullSpeed) ** 4), 1e-9, 'hull only');
  close(resistance(2, 300, k) - resistance(2, 0, k), 300 ** 2 / (k.keel * 4), 1e-9, 'keel drag');
  close(resistance(4, 300, k) - resistance(4, 0, k), 300 ** 2 / (k.keel * 16), 1e-9, 'keel drag at twice the speed');
  const ice = CRAFTS.iceboat;
  close(resistance(10, 100, ice), ice.friction + 100 * Math.tan(DEG), 1e-9, 'runners');
});

test('across the wind, a still boat is driven by the lift and shoved by the drag', () => {
  // Wind from straight abeam: lift points along the heading, drag to leeward.
  const c = CRAFTS.dinghy;
  const f = forces(0, 90 * DEG, 5, c, 15 * DEG);
  close(f.gamma, 90 * DEG, 1e-12, 'apparent wind abeam');
  close(f.drive, f.lift, 1e-9, 'drive is the lift');
  close(f.side, f.drag, 1e-9, 'side force is the drag');
  // Wind from 60° off the bow: drive = L sin 60° - D cos 60°, side = L cos 60° + D sin 60°.
  const g = forces(0, 60 * DEG, 5, c, 15 * DEG);
  close(g.drive, g.lift * Math.sin(60 * DEG) - g.drag * Math.cos(60 * DEG), 1e-9, 'drive at 60°');
  close(g.side, g.lift * Math.cos(60 * DEG) + g.drag * Math.sin(60 * DEG), 1e-9, 'side at 60°');
  const q = 0.5 * 1.225 * 25;
  const { cl, cd } = sailCoefficients(15 * DEG, c);
  close(g.lift, q * c.area * cl, 1e-9, 'lift');
  close(g.drag, q * (c.area * cd + c.windage), 1e-9, 'drag with windage');
});

test('drive and side force are the lift and drag turned onto the boat', () => {
  const f = forces(2, 90 * DEG, 5, CRAFTS.dinghy, 15 * DEG);
  close(Math.hypot(f.drive, f.side), Math.hypot(f.lift, f.drag), 1e-9, 'same total force');
  close(f.sheet, f.gamma - 15 * DEG, 1e-12, 'sheeting angle');
  close(f.net, f.drive - f.water, 1e-12, 'net');
});

test('the best trim is at least as good as any other', () => {
  const c = CRAFTS.dinghy;
  const t = bestTrim(2, 60 * DEG, 5, c);
  const [lo, hi] = trimRange(apparentWind(2, 60 * DEG, 5).angle, c.minSheet);
  for (let i = 0; i <= 200; i += 1) {
    const a = lo + ((hi - lo) * i) / 200;
    assert.ok(forces(2, 60 * DEG, 5, c, a).net <= t.net + 1e-9);
  }
  assert.equal(bestTrim(2, 0, 5, c), null, 'head to wind there is no trim');
});

test('the steady speed balances the forces and nothing faster does', () => {
  for (const craft of Object.values(CRAFTS)) {
    for (const deg of [50, 90, 135, 180]) {
      const s = boatSpeed(deg * DEG, 6, craft);
      assert.ok(s.speed > 0, `${craft.name} at ${deg}° should move`);
      close(s.net, 0, 1e-3 * Math.max(1, s.water), `${craft.name} at ${deg}° balanced`);
      const faster = bestTrim(s.speed * 1.01, deg * DEG, 6, craft);
      assert.ok(faster.net < 0, `${craft.name} at ${deg}°: 1% faster should not hold`);
    }
  }
});

test('no craft sails straight into the wind', () => {
  for (const craft of Object.values(CRAFTS)) {
    const s = boatSpeed(0, 6, craft);
    assert.equal(s.speed, 0);
    assert.ok(s.sheet >= 0 && s.sheet <= Math.PI / 2, 'a still boat still has a sail');
    const tight = craft.keel === Infinity ? 15 : 20;
    assert.equal(boatSpeed(tight * DEG, 6, craft).speed, 0, `${craft.name} cannot point ${tight}° off the wind`);
  }
  assert.equal(boatSpeed(90 * DEG, 0, CRAFTS.dinghy).speed, 0, 'no wind, no speed');
});

test('boats sail slower than the wind; an iceboat several times faster', () => {
  const W = 5;
  const dinghy = polar(W, CRAFTS.dinghy, 5);
  const ice = polar(W, CRAFTS.iceboat, 5);
  const fastest = (p) => Math.max(...p.map((q) => q.speed));
  assert.ok(fastest(dinghy) < W && fastest(dinghy) > 0.4 * W, `dinghy ${fastest(dinghy)}`);
  assert.ok(fastest(ice) > 3 * W, `iceboat ${fastest(ice)}`);
  const edge = noGoEdge(dinghy);
  assert.ok(edge >= 25 && edge <= 45, `no-go edge ${edge}`);
});

test('downwind an iceboat makes better progress by gybing than running straight', () => {
  const p = polar(5, CRAFTS.iceboat, 2);
  const { up, down } = bestVmg(p);
  const run = p[p.length - 1];
  assert.equal(run.deg, 180);
  assert.ok(down.vmg > 2 * run.speed, `gybing ${down.vmg} vs running ${run.speed}`);
  assert.ok(down.deg > 120 && down.deg < 160, `best downwind heading ${down.deg}`);
  assert.ok(down.vmg > 5, 'downwind faster than the wind');
  assert.ok(up.deg > 35 && up.deg < 70, `best upwind heading ${up.deg}`);
});

test('a dinghy\'s speeds scale with the wind; a keelboat hits its hull speed', () => {
  const ratio = (W, craft) => boatSpeed(90 * DEG, W, craft).speed / W;
  close(ratio(3, CRAFTS.dinghy), ratio(9, CRAFTS.dinghy), 0.01, 'dinghy speed for its wind');
  assert.ok(ratio(9, CRAFTS.keelboat) < 0.8 * ratio(3, CRAFTS.keelboat), 'keelboat slows for its wind');
  assert.ok(boatSpeed(90 * DEG, 12, CRAFTS.keelboat).speed < 1.3 * CRAFTS.keelboat.hullSpeed);
});

test('the no-go edge is a whole degree: everything below it stands still, it moves', () => {
  for (const craft of Object.values(CRAFTS)) {
    for (const W of [3, 8]) {
      const edge = noGoEdge(polar(W, craft, 2), W, craft);
      assert.ok(edge > 10 && edge < 45, `${craft.name} in ${W} m/s: edge ${edge}`);
      for (let d = edge - 3; d < edge; d += 1) assert.equal(boatSpeed(d * DEG, W, craft).speed, 0, `${craft.name} ${W} m/s ${d}°`);
      for (let d = edge; d < edge + 3; d += 1) assert.ok(boatSpeed(d * DEG, W, craft).speed > 0, `${craft.name} ${W} m/s ${d}°`);
    }
  }
});

test('at the edge of the no-go zone the speed is found even when the scan steps over it', () => {
  const craft = CRAFTS.keelboat;
  const W = 5;
  const edge = noGoEdge(polar(W, craft, 2), W, craft);
  const fine = boatSpeed(edge * DEG, W, craft);
  assert.ok(fine.speed > 0);
  close(fine.net, 0, 1e-3 * Math.max(1, fine.water), 'balanced at the edge');
  // A coarse scan alone misses it: no step of 20 balances there.
  let any = false;
  for (let i = 1; i <= 20; i += 1) {
    const t = bestTrim((8 * W * i) / 20, edge * DEG, W, craft, 24);
    if (t && t.net >= 0) any = true;
  }
  assert.equal(any, false, 'a 20-step scan should step over the sliver');
  assert.ok(boatSpeed(edge * DEG, W, craft, { steps: 20 }).speed > 0, 'the search still finds it');
});

test('the polar comes with its no-go edge narrowed to the degree', async () => {
  const { polarWithEdge } = await import('../src/sail.js');
  const { points, noGo } = polarWithEdge(5, CRAFTS.keelboat);
  assert.equal(points.length, 91);
  assert.equal(noGo, noGoEdge(points, 5, CRAFTS.keelboat));
  assert.equal(boatSpeed((noGo - 1) * DEG, 5, CRAFTS.keelboat).speed, 0);
  assert.ok(boatSpeed(noGo * DEG, 5, CRAFTS.keelboat).speed > 0);
});
