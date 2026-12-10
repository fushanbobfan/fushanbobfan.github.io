import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  G, ballMass, hertzStiffness, hertzCollision, bounceOf, dampingFor, makeCradle, lift, advance, step,
  energy, momentum, velocities, ballEnergies, REFERENCE_SPEED,
} from '../src/physics.js';

const DEG = Math.PI / 180;
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

// Swing until the first impact has finished and return it.
function firstImpact(c, limit = 2) {
  while (!c.lastEpisode && c.time < limit) advance(c, 0.01);
  assert.ok(c.lastEpisode, 'an impact happened');
  return c.lastEpisode;
}
const striker = (e) => Math.max(...e.before.map(Math.abs));
const ratios = (e) => [...e.after].map((v) => v / striker(e));

test('a 25 mm steel ball and the Hertz constant for two of them', () => {
  close(ballMass(0.0125), 7850 * (4 / 3) * Math.PI * 0.0125 ** 3, 1e-12);
  close(ballMass(0.0125), 0.0642, 1e-4);
  // K = (4/3) E* sqrt(R/2) with E* = E / (2 (1 - ν²)).
  const eStar = 200e9 / (2 * (1 - 0.29 ** 2));
  close(hertzStiffness(0.0125), (4 / 3) * eStar * Math.sqrt(0.00625), 1);
});

test('a free Hertz collision without damping gives back all its speed', () => {
  const k = hertzStiffness(0.0125);
  const m = ballMass(0.0125) / 2;
  close(bounceOf(k, m, 0.5, 0), 1, 1e-4);
  close(bounceOf(k, m, 0.05, 0), 1, 1e-4);
});

test('the damping is set so balls meeting at the reference speed bounce back as asked', () => {
  const k = hertzStiffness(0.0125);
  const m = ballMass(0.0125) / 2;
  assert.equal(dampingFor(k, m, 1), 0);
  for (const e of [0.98, 0.9, 0.8]) {
    const alpha = dampingFor(k, m, e);
    close(bounceOf(k, m, REFERENCE_SPEED, alpha), e, 1e-6, `e ${e}`);
    // Hunt-Crossley damping loses more of a faster meeting.
    assert.ok(bounceOf(k, m, 1, alpha) < e);
    assert.ok(bounceOf(k, m, 0.1, alpha) > e);
  }
});

test('one ball swung on its own keeps the pendulum period of small swings', () => {
  // Two balls far apart never meet.
  const c = makeCradle({ count: 2, gap: 0.1, drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 2 * DEG }]);
  const crossings = [];
  let last = c.theta[0];
  while (crossings.length < 5) {
    step(c);
    if (last < 0 && c.theta[0] >= 0) crossings.push(c.time);
    last = c.theta[0];
  }
  const period = (crossings[4] - crossings[0]) / 4;
  // 2π sqrt(L/g) (1 + θ²/16) for amplitude θ.
  const expected = 2 * Math.PI * Math.sqrt(0.2 / G) * (1 + (2 * DEG) ** 2 / 16);
  close(period, expected, expected * 1e-3);
});

test('two steel balls swap their speeds in the Hertz contact time', () => {
  const c = makeCradle({ count: 2, drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 20 * DEG }]);
  const e = firstImpact(c);
  const [a, b] = ratios(e);
  close(a, 0, 1e-3);
  close(b, 1, 1e-3);
  const m = ballMass(0.0125) / 2;
  const { duration } = hertzCollision(hertzStiffness(0.0125), m, striker(e));
  close(e.end - e.start, duration, duration * 0.05, 'contact time');
});

test('with instant bounces, k balls lifted send exactly k out the other side', () => {
  for (let k = 1; k <= 4; k++) {
    const c = makeCradle({ mode: 'ideal', drag: 0 });
    lift(c, [{ side: 'left', count: k, angle: 25 * DEG }]);
    const r = ratios(firstImpact(c));
    r.forEach((v, i) => close(v, i >= 5 - k ? 1 : 0, 1e-3, `k ${k} ball ${i}`));
  }
});

test('with instant bounces, one ball from each side bounces both back', () => {
  const c = makeCradle({ mode: 'ideal', drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 20 * DEG }, { side: 'right', count: 1, angle: 20 * DEG }]);
  const r = ratios(firstImpact(c));
  close(r[0], -1, 1e-3);
  close(r[4], 1, 1e-3);
  for (const v of r.slice(1, 4)) close(v, 0, 1e-3);
});

test('instant bounces with restitution e share the speed as (1 - e)/2 and (1 + e)/2', () => {
  const c = makeCradle({ count: 2, mode: 'ideal', restitution: 0.9, drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 20 * DEG }]);
  const [a, b] = ratios(firstImpact(c));
  close(a, 0.05, 1e-3);
  close(b, 0.95, 1e-3);
});

test('a heavy striker drives a light ball off faster than it came in', () => {
  const m = ballMass(0.0125);
  const c = makeCradle({ count: 2, mode: 'ideal', masses: [2 * m, m], drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 20 * DEG }]);
  const [a, b] = ratios(firstImpact(c));
  close(a, 1 / 3, 1e-3);
  close(b, 4 / 3, 1e-3);
});

test('steel balls hung apart behave like the instant bounces', () => {
  const c = makeCradle({ gap: 0.001, drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  const r = ratios(firstImpact(c));
  assert.ok(r[4] > 0.999, String(r));
  for (const v of r.slice(0, 4)) assert.ok(Math.abs(v) < 0.002, String(r));
});

test('touching steel balls spread the blow: the last ball leaves a little slow and others move', () => {
  const one = makeCradle({ drag: 0 });
  lift(one, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  const r1 = ratios(firstImpact(one));
  assert.ok(r1[4] > 0.97 && r1[4] < 0.995, String(r1));
  assert.ok(r1[3] > 0.05, String(r1));
  assert.ok(r1[0] < 0, 'the striker bounces back a little');

  const two = makeCradle({ drag: 0 });
  lift(two, [{ side: 'left', count: 2, angle: 25 * DEG }]);
  const r2 = ratios(firstImpact(two));
  assert.ok(r2[4] > 1.05, `the last ball leaves faster than the strikers came in: ${r2}`);
  assert.ok(r2[3] < 0.95, String(r2));
});

test('an impact between perfectly elastic balls keeps energy and momentum', () => {
  for (const options of [{}, { gap: 0.001 }, { mode: 'ideal' }]) {
    const c = makeCradle({ ...options, drag: 0 });
    lift(c, [{ side: 'left', count: 2, angle: 25 * DEG }]);
    const e0 = energy(c);
    const e = firstImpact(c);
    close(energy(c), e0, e0 * 1e-4, `energy ${JSON.stringify(options)}`);
    const p = (v) => v.reduce((s, x) => s + x * c.masses[0], 0);
    const scale = p(e.before);
    // Gravity acts during an impact with gaps, so allow for it.
    close(p(e.after), scale, Math.abs(scale) * (options.gap ? 5e-3 : 1e-3), `momentum ${JSON.stringify(options)}`);
  }
});

test('energy drains away when the balls are not perfectly elastic', () => {
  const c = makeCradle({ restitution: 0.9, drag: 0 });
  lift(c, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  const e0 = energy(c);
  firstImpact(c);
  assert.ok(energy(c) < 0.99 * e0);
});

test('lifting resets the clock, the impacts and every ball not lifted', () => {
  const c = makeCradle();
  lift(c, [{ side: 'right', count: 2, angle: 30 * DEG }]);
  assert.deepEqual([...c.theta].map((t) => Math.round(t / DEG)), [0, 0, 0, 30, 30]);
  advance(c, 0.5);
  assert.ok(c.impacts > 0);
  lift(c, [{ side: 'left', count: 1, angle: 10 * DEG }]);
  assert.equal(c.time, 0);
  assert.equal(c.impacts, 0);
  assert.equal(c.lastEpisode, null);
  assert.deepEqual([...c.omega], [0, 0, 0, 0, 0]);
  assert.deepEqual([...c.theta].map((t) => Math.round(t / DEG)), [-10, 0, 0, 0, 0]);
  assert.equal(momentum(c), 0);
  assert.deepEqual([...velocities(c)], [0, 0, 0, 0, 0]);
});

test('a few seconds of a touching steel chain take a modest number of steps', () => {
  const c = makeCradle();
  lift(c, [{ side: 'left', count: 1, angle: 30 * DEG }]);
  const steps = advance(c, 3);
  assert.ok(steps < 150000, `${steps} steps`);
  assert.ok(c.impacts >= 6);
});

test('many short advances add up to exactly the time asked', () => {
  const c = makeCradle();
  lift(c, [{ side: 'left', count: 1, angle: 30 * DEG }]);
  for (let i = 0; i < 60; i++) advance(c, 0.05 / 60);
  close(c.time, 0.05, 1e-12);
  for (let i = 0; i < 144; i++) advance(c, 1 / 144);
  close(c.time, 1.05, 1e-9);
});

test("each ball's energy adds up to the total when no pair is squeezed", () => {
  const c = makeCradle({ drag: 0 });
  lift(c, [{ side: 'left', count: 2, angle: 30 * DEG }]);
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  close(sum(ballEnergies(c)), energy(c), 1e-15);
  const e = ballEnergies(c);
  close(e[0], e[1], 1e-15);
  assert.equal(e[2], 0);
  advance(c, 1);
  if (!c.pushing) close(sum(ballEnergies(c)), energy(c), energy(c) * 1e-6);
});

test('the Hertz constant for two different materials', async () => {
  const { pairStiffness, MATERIALS } = await import('../src/physics.js');
  close(pairStiffness(0.0125, MATERIALS.steel, MATERIALS.steel), hertzStiffness(0.0125), 1e-3);
  const { steel, carbide } = MATERIALS;
  const eStar = 1 / ((1 - 0.29 ** 2) / 200e9 + (1 - 0.22 ** 2) / 600e9);
  close(pairStiffness(0.0125, steel, carbide), (4 / 3) * eStar * Math.sqrt(0.00625), 1);
  assert.ok(pairStiffness(0.0125, steel, carbide) > hertzStiffness(0.0125));
  assert.ok(pairStiffness(0.0125, steel, MATERIALS.aluminium) < hertzStiffness(0.0125));
});

test('a ball of another material weighs what its density says and meets its neighbour as that pair', async () => {
  const { MATERIALS } = await import('../src/physics.js');
  const c = makeCradle({ materials: ['carbide'], restitution: 0.9 });
  close(c.masses[0], ballMass(0.0125, 15600), 1e-12);
  close(c.masses[1], ballMass(0.0125), 1e-12);
  assert.equal(c.materials[0], 'carbide');
  assert.notEqual(c.stiffness[0], c.stiffness[1]);
  const m = (c.masses[0] * c.masses[1]) / (c.masses[0] + c.masses[1]);
  close(bounceOf(c.stiffness[0], m, REFERENCE_SPEED, c.alpha[0]), 0.9, 1e-6);
  close(bounceOf(c.stiffness[1], ballMass(0.0125) / 2, REFERENCE_SPEED, c.alpha[1]), 0.9, 1e-6);
  assert.ok(MATERIALS.aluminium.density < MATERIALS.steel.density);
});

test('a heavy or light striker hitting a steel ball shares speed by the rule for two masses', () => {
  for (const material of ['carbide', 'aluminium']) {
    const c = makeCradle({ count: 2, materials: [material], drag: 0 });
    lift(c, [{ side: 'left', count: 1, angle: 20 * DEG }]);
    const [a, b] = ratios(firstImpact(c));
    const [m1, m2] = c.masses;
    close(a, (m1 - m2) / (m1 + m2), 2e-3, material);
    close(b, (2 * m1) / (m1 + m2), 2e-3, material);
  }
});
