import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, outline } from '../src/shapes.js';
import { bodyOf, massOf } from '../src/mass.js';
import { equilibria, heights, profile, pose, settleFrom, torqueSign, phiOf, wrap } from '../src/rest.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const R = 0.06;

test('a solid disc and a ring have the textbook radii of gyration', () => {
  const plate = bodyOf(SHAPES.disc, 'solid');
  close(plate.centre.x, 0, 1e-12, 'x');
  close(plate.centre.y, 0, 1e-12, 'y');
  close(plate.k2, (R * R) / 2, 1e-7, 'plate');
  close(bodyOf(SHAPES.disc, 'shell').k2, R * R, 1e-7, 'ring');
});

test('a solid ellipse has k^2 = (a^2 + b^2) / 4', () => {
  const a = 1.3 * R;
  const b = 0.8 * R;
  close(bodyOf(SHAPES.ellipse, 'solid').k2, (a * a + b * b) / 4, 1e-7, 'ellipse');
});

test('ballast moves the centre of mass and adds its share of inertia', () => {
  const body = bodyOf(SHAPES.disc, 'solid');
  const { G, k2 } = massOf(body, { x: 0, y: -0.04 }, 0.5);
  close(G.y, -0.02, 1e-12, 'G halfway');
  // 0.5 (R^2/2 + 0.02^2) + 0.5 (0.02^2)
  close(k2, 0.5 * ((R * R) / 2 + 0.0004) + 0.5 * 0.0004, 1e-7, 'k2');
  assert.deepEqual(massOf(body, { x: 0.01, y: 0 }, 0).G, body.centre);
});

test('a disc weighted below its centre has one rest and one balance point', () => {
  const G = { x: 0, y: -0.02 };
  const { rests, neutral } = equilibria(SHAPES.disc, G);
  assert.equal(neutral, false);
  assert.equal(rests.length, 2);
  const [down] = rests.filter((r) => r.stable);
  const [up] = rests.filter((r) => !r.stable);
  close(down.theta, 0, 1e-9, 'stands upright');
  close(down.height, R - 0.02, 1e-12, 'G low');
  close(Math.abs(up.theta), Math.PI, 1e-9, 'balances upside down');
  close(up.height, R + 0.02, 1e-12, 'G high');
});

test('a disc weighted at its centre is balanced everywhere', () => {
  assert.equal(equilibria(SHAPES.disc, { x: 0, y: 0 }).neutral, true);
  assert.equal(settleFrom(SHAPES.disc, { x: 0, y: 0 }, 1), null);
});

test('a uniform ellipse rests on its flat sides and balances on its ends', () => {
  for (const kind of ['solid', 'shell']) {
    const { G } = massOf(bodyOf(SHAPES.ellipse, kind), { x: 0, y: 0 }, 0);
    const { rests } = equilibria(SHAPES.ellipse, G);
    assert.equal(rests.length, 4, kind);
    for (const r of rests) {
      const flat = Math.abs(Math.sin(r.theta)) < 1e-6;
      assert.equal(r.stable, flat, `${kind} at ${r.theta}`);
      close(r.height, flat ? 0.8 * R : 1.3 * R, 1e-7, 'height');
    }
  }
});

test('every uniform shape has at least two stable rests', () => {
  for (const [key, shape] of Object.entries(SHAPES)) {
    if (key === 'disc') continue;
    for (const kind of ['solid', 'shell']) {
      const { G } = massOf(bodyOf(shape, kind), { x: 0, y: 0 }, 0);
      const { rests } = equilibria(shape, G);
      const stable = rests.filter((r) => r.stable).length;
      assert.ok(stable >= 2, `${key} ${kind}: ${stable}`);
      assert.equal(rests.length, 2 * stable, `${key} ${kind}`);
    }
  }
});

test('rests alternate between stable and unstable round the turn', () => {
  const { G } = massOf(bodyOf(SHAPES.pebble), { x: 0.01, y: -0.02 }, 0.3);
  const { rests } = equilibria(SHAPES.pebble, G);
  for (let i = 0; i < rests.length; i++) {
    assert.notEqual(rests[i].stable, rests[(i + 1) % rests.length].stable);
  }
});

test('enough ballast low in an egg leaves a single way to rest', () => {
  const body = bodyOf(SHAPES.egg);
  const { G } = massOf(body, { x: 0, y: -0.05 }, 0.6);
  const { rests } = equilibria(SHAPES.egg, G);
  assert.equal(rests.filter((r) => r.stable).length, 1);
  assert.equal(rests.length, 2);
});

test('at each rest G lies straight above the contact point', () => {
  const { G } = massOf(bodyOf(SHAPES.triangle), { x: 0.01, y: 0.005 }, 0.2);
  for (const r of equilibria(SHAPES.triangle, G).rests) {
    const g = pose(SHAPES.triangle, r.theta).toFloor(G);
    close(g.x, 0, 1e-9, 'above');
    close(g.y, r.height, 1e-9, 'height');
  }
});

test('posed on the floor, the outline touches it at one point and never sinks', () => {
  const pts = outline(SHAPES.pebble, 1440);
  for (const theta of [-2.5, -1, 0, 0.4, 3]) {
    const P = pose(SHAPES.pebble, theta);
    const ys = pts.map((q) => P.toFloor(q).y);
    close(Math.min(...ys), 0, 1e-6, `lowest at ${theta}`);
    const c = P.toFloor(P.contact);
    close(c.x, 0, 1e-15, 'contact x');
    close(c.y, 0, 1e-15, 'contact y');
    const back = P.toBody(P.toFloor({ x: 0.01, y: -0.02 }));
    close(back.x, 0.01, 1e-15, 'round trip x');
    close(back.y, -0.02, 1e-15, 'round trip y');
  }
});

test('the height of G as the toy rolls matches the posed drawing', () => {
  const G = { x: 0.005, y: -0.01 };
  for (const pt of profile(SHAPES.egg, G, 37)) {
    close(pose(SHAPES.egg, pt.theta).toFloor(G).y, pt.height, 1e-12, `at ${pt.theta}`);
  }
});

test('let go off its rest, a toy turns back toward it', () => {
  const { G } = massOf(bodyOf(SHAPES.ellipse), { x: 0, y: 0 }, 0);
  assert.equal(torqueSign(SHAPES.ellipse, G, 0.3), -1);
  assert.equal(torqueSign(SHAPES.ellipse, G, -0.3), 1);
  close(settleFrom(SHAPES.ellipse, G, 0.3).theta, 0, 1e-9, 'back upright');
  close(Math.abs(settleFrom(SHAPES.ellipse, G, 2).theta), Math.PI, 1e-9, 'over onto the other side');
  close(settleFrom(SHAPES.ellipse, G, 0).theta, 0, 1e-9, 'already resting');
});

test('angles wrap into (-pi, pi]', () => {
  close(wrap(3 * Math.PI), Math.PI, 1e-12, 'pi');
  close(wrap(-Math.PI), Math.PI, 1e-12, '-pi');
  close(phiOf(0), -Math.PI / 2, 1e-12, 'upright');
  const { dh } = heights(SHAPES.disc, { x: 0, y: -0.01 });
  close(dh(-Math.PI / 2), 0, 1e-15, 'level at the bottom');
});

test('a centre of mass right at the centre of curvature still gets a rest', () => {
  // The rounded triangle's bottom has radius of curvature 0.36 R and stands
  // 1.08 R from the shape's centre, so its centre of curvature is 0.72 R below.
  const G = { x: 0, y: -0.72 * R };
  const { rests } = equilibria(SHAPES.triangle, G);
  const bottom = rests.find((r) => Math.abs(r.theta) < 1e-9);
  assert.ok(bottom, 'the bottom is a level spot');
  close(bottom.stiffness, 0, 1e-12, 'flat to second order');
  assert.equal(bottom.stable, true);
  assert.ok(rests.some((r) => r.stable) && rests.some((r) => !r.stable));
});

test('two rests and a balance point crowded together near the evolute are all found', () => {
  // Just inside the ellipse evolute's cusp on its long axis, the end at
  // phi = 0 is a balance point flanked by two rests about 0.001 rad away
  // (the exact normals of the ellipse through G).
  const a = 0.078;
  const b = 0.048;
  const B = a * a - b * b;
  const x = B / a - 1e-8;
  const G = { x, y: 0 };
  const side = Math.acos((x * b) / Math.sqrt(B * (B - x * x)));
  const { rests } = equilibria(SHAPES.ellipse, G);
  // The two near phi = 0, the balance point between them, and the far end.
  assert.equal(rests.length, 4);
  assert.equal(rests.filter((r) => r.stable).length, 2);
  const near = rests.filter((r) => Math.abs(r.phi) < 0.01).map((r) => r.phi).sort((p, q) => p - q);
  assert.equal(near.length, 3);
  close(near[0], -side, 1e-9, 'lower rest');
  close(near[1], 0, 1e-12, 'balance point');
  close(near[2], side, 1e-9, 'upper rest');
});

test('a zero of h exactly on a sample or midpoint does not hide its neighbour', () => {
  for (const G of [
    { x: 0.048461438461538456, y: -1.2027586270996896e-10 },
    { x: 0.048461278352628194, y: -5.330266154463342e-10 },
  ]) {
    const { rests } = equilibria(SHAPES.ellipse, G);
    assert.equal(rests.length, 4, `${G.x}`);
    assert.equal(rests.filter((r) => r.stable).length, 2, `${G.x}`);
  }
});

test('at the evolute cusp the merged rest is counted once', () => {
  const G = { x: (0.078 ** 2 - 0.048 ** 2) / 0.078, y: 0 };
  const { rests } = equilibria(SHAPES.ellipse, G);
  assert.equal(rests.length, 2);
  assert.equal(rests.filter((r) => r.stable).length, 1);
});
