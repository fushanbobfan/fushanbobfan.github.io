import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  G, TOY, makeSpring, hanging, step, stepSize, nonDecreasing, isClosed, centreOfMass, momentum, lumpSize, continuum,
} from '../src/spring.js';

function drop(spring, until, onStep) {
  let s = hanging(spring);
  const h = stepSize(spring);
  while (s.t < until) {
    s = step(s, h, spring);
    if (onStep) onStep(s);
  }
  return s;
}

test('pooling gives the weighted least-squares non-decreasing fit and keeps the weighted sum', () => {
  const values = [3, 1, 2, 5, 4, 4, 0];
  const weights = [1, 2, 1, 1, 3, 1, 2];
  const fit = nonDecreasing(values, weights);
  for (let i = 1; i < fit.length; i++) assert.ok(fit[i] >= fit[i - 1]);
  const sum = (a) => a.reduce((acc, v, i) => acc + v * weights[i], 0);
  assert.ok(Math.abs(sum(fit) - sum(values)) < 1e-12);
  // Brute-force check against random non-decreasing candidates: none fits better.
  const cost = (a) => a.reduce((acc, v, i) => acc + weights[i] * (v - values[i]) ** 2, 0);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let trial = 0; trial < 2000; trial++) {
    const cand = values.map(() => rand() * 6 - 1).sort((a, b) => a - b);
    assert.ok(cost(cand) >= cost(fit) - 1e-12);
  }
  // The exact fit of this fixture, worked by hand.
  const expected = [5 / 3, 5 / 3, 2, 3, 3, 3, 3];
  fit.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-12, `entry ${i}`));
  // Already ordered input comes back unchanged.
  assert.deepEqual([...nonDecreasing([1, 2, 3], [1, 1, 1])], [1, 2, 3]);
});

test('the hanging spring is at rest: every coil feels no net force', () => {
  const sp = makeSpring({ weight: 0.05 });
  const s0 = hanging(sp);
  const s1 = step(s0, stepSize(sp), sp);
  // One step after the hand lets go, only the top coil and its neighbour have
  // moved: every coil further down still feels forces that cancel.
  for (let i = 2; i < sp.n; i++) assert.ok(Math.abs(s1.x[i] - s0.x[i]) < 1e-12, `coil ${i}`);
  assert.ok(s1.x[0] > s0.x[0]);
});

test('the hanging length of the chain equals the continuum length', () => {
  for (const opts of [{}, { weight: 0.057 }, { mass: 0.35, stiffness: 2.4, closedLength: 0.12 }]) {
    const sp = makeSpring(opts);
    const c = continuum(sp);
    const x = hanging(sp).x;
    assert.ok(Math.abs(x[sp.n - 1] - c.length) < 1e-12, JSON.stringify(opts));
  }
  // The toy spring: 6 cm closed plus g M / (2 k).
  assert.ok(Math.abs(continuum(makeSpring()).length - (0.06 + (G * 0.2) / 2)) < 1e-12);
});

test('the collapse time formula: sqrt(M / 3k) bare, sqrt(M / k) under a heavy weight', () => {
  const c = continuum(makeSpring());
  assert.ok(Math.abs(c.collapse - Math.sqrt(0.2 / 3)) < 1e-12);
  const heavy = continuum(makeSpring({ weight: 1000 }));
  assert.ok(Math.abs(heavy.collapse - Math.sqrt(0.2)) < 1e-4);
  // The front reaches the whole mass exactly at the collapse time.
  // Near the bottom the front races ahead, so a tiny change in time moves it a lot.
  assert.ok(Math.abs(c.front(c.collapse * (1 - 1e-9)) - 0.2) < 1e-4);
  assert.equal(c.front(c.collapse), 0.2);
  // Bare, the top falls three times as far as a ball before the bottom moves.
  assert.ok(Math.abs(c.topDrop / c.ballDrop - 3) < 1e-12);
});

test('the continuum top meets the bottom at the collapse and then falls freely', () => {
  for (const w of [0, 0.057]) {
    const c = continuum(makeSpring({ weight: w }));
    const before = c.top(c.collapse * (1 - 1e-9));
    assert.ok(Math.abs(before + 0.06 - c.length) < 1e-6);
    // Its centre of mass falls as g t^2 / 2 throughout; check after the collapse.
    const t = c.collapse + 0.2;
    const sp = makeSpring({ weight: w });
    const L = sp.closedLength;
    // Fully closed: centre of the uniform spring L/2 below the top, the weight at L.
    const centre = (sp.mass * (c.top(t) + L / 2) + w * (c.top(t) + L)) / (sp.mass + w);
    assert.ok(Math.abs(centre - c.centre(t)) < 1e-9, `weight ${w}`);
  }
});

test('the bottom of the chain stays put until the lump arrives', () => {
  for (const opts of [{ coils: 160 }, { coils: 160, weight: 0.057 }, { coils: 160, mass: 0.12, stiffness: 2.5 }]) {
    const sp = makeSpring(opts);
    const c = continuum(sp);
    const b0 = hanging(sp).x[sp.n - 1];
    let moved = null;
    const end = drop(sp, c.collapse * 1.2, (s) => {
      if (moved === null && s.x[sp.n - 1] - b0 > 1e-4) moved = s.t;
    });
    assert.ok(moved !== null, 'the bottom does move in the end');
    // The bottom first moves a tenth of a millimetre within 1.5% of the continuum collapse time.
    assert.ok(Math.abs(moved / c.collapse - 1) < 0.015, `${JSON.stringify(opts)}: moved at ${moved}, expected ${c.collapse}`);
    // The chain closes up at the same moment, to the same accuracy.
    assert.ok(Math.abs(end.closedAt / c.collapse - 1) < 0.015);
  }
});

test('the chain approaches the continuum as the coils get finer', () => {
  const c = continuum(makeSpring());
  const errors = [40, 80, 160].map((coils) => {
    const sp = makeSpring({ coils });
    let worst = 0;
    drop(sp, c.collapse * 1.3, (s) => {
      worst = Math.max(worst, Math.abs(s.x[0] - c.top(s.t)));
    });
    return worst;
  });
  assert.ok(errors[1] < errors[0] && errors[2] < errors[1], errors.join(', '));
  assert.ok(errors[2] < 0.01);
});

test('momentum grows as M g t exactly and the centre of mass follows the integrator exactly', () => {
  const sp = makeSpring({ weight: 0.03 });
  const total = sp.mass + sp.weight;
  const h = stepSize(sp);
  const c0 = centreOfMass(hanging(sp), sp);
  let k = 0;
  drop(sp, 0.5, (s) => {
    k++;
    assert.ok(Math.abs(momentum(s, sp) - total * G * k * h) < 1e-9 * total);
    // Symplectic Euler moves the centre by g h^2 k (k + 1) / 2 after k steps.
    assert.ok(Math.abs(centreOfMass(s, sp) - c0 - (G * h * h * k * (k + 1)) / 2) < 1e-9);
  });
});

test('no two coils ever pass closer than the closed gap', () => {
  const sp = makeSpring({ coils: 60, weight: 0.05 });
  drop(sp, 0.6, (s) => {
    for (let i = 0; i < sp.n - 1; i++) assert.ok(s.x[i + 1] - s.x[i] >= sp.gap - 1e-9);
  });
});

test('the lump grows from the top and the spring ends fully closed', () => {
  const sp = makeSpring();
  const c = continuum(sp);
  let lastLump = 1;
  const end = drop(sp, c.collapse * 1.1, (s) => {
    const n = lumpSize(s, sp);
    assert.ok(n >= lastLump);
    lastLump = n;
  });
  assert.equal(lumpSize(end, sp), sp.n);
  assert.ok(isClosed(end.x, sp.gap));
  // Once closed, every coil moves together.
  for (let i = 1; i < sp.n; i++) assert.ok(Math.abs(end.v[i] - end.v[0]) < 1e-9);
  // The kinetic energy lost to the coils closing makes the top's start speed
  // finite: just after release it is near g sqrt(M / k).
  assert.ok(Math.abs(c.kick - G * Math.sqrt(0.2)) < 1e-12);
});

test("the chain's top coil reaches the rope's starting speed within a few hundredths of a second", () => {
  for (const opts of [{}, { mass: 0.4, stiffness: 0.5 }, { mass: 0.1, stiffness: 3 }]) {
    const sp = makeSpring(opts);
    const c = continuum(sp);
    let reached = null;
    drop(sp, 0.06, (s) => {
      if (reached === null && s.v[0] >= 0.85 * c.kick) reached = s.t;
    });
    assert.ok(reached !== null && reached < 0.05, `${JSON.stringify(opts)}: ${reached}`);
  }
});

test('the toy defaults and bad input', () => {
  assert.equal(TOY.coils, 80);
  assert.throws(() => makeSpring({ coils: 2 }), RangeError);
});
