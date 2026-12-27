import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, STEP, WHEELS, wheelOf } from '../src/wheel.js';
import { flatFor, roadFor } from '../src/road.js';
import { BENCH, COLOURS, SCENE, drawBench, drawScene, lowest, onBench, stretch, thumbnail } from '../src/draw.js';

// Records what is drawn, and where, ignoring the turned frame of the glass.
function recorder() {
  const arcs = [];
  const ctx = new Proxy({}, {
    get: (own, name) => own[name] ?? ((...args) => { if (name === 'arc') arcs.push({ args, own: { ...own } }); }),
    set: (own, name, value) => { own[name] = value; return true; },
  });
  return { ctx, arcs };
}
const show = (key, flat, distance) => {
  const wheel = wheelOf(key);
  const { ctx, arcs } = recorder();
  drawScene(ctx, { wheel, road: flat ? flatFor(wheel) : roadFor(wheel), flat, distance, collides: key === 'triangle' }, COLOURS.light);
  return arcs.map(({ args: [x, y, r] }) => ({ x, y, r }));
};

test('a stretch of road runs from end to end and keeps the bottoms of its dips', () => {
  const wheel = wheelOf('square');
  const road = roadFor(wheel);
  const line = stretch(road, -3, 3);
  assert.equal(line[0].x, -3);
  assert.equal(line.at(-1).x, 3);
  assert.ok(line.every((p, k) => k === 0 || p.x > line[k - 1].x));
  assert.equal(Math.max(...line.map((p) => p.depth)), wheel[N / 8]);
});

test('on its own road the foot is straight below the axle and the axles never rise', () => {
  for (const key of Object.keys(WHEELS)) {
    for (const distance of [0, 0.4, 2.9, -7.7]) {
      const arcs = show(key, false, distance);
      const [feet, axles] = [arcs.filter((a) => a.r === 6), arcs.filter((a) => a.r === 8)];
      assert.equal(feet.length, 2);
      axles.forEach((axle, k) => {
        assert.equal(axle.y, SCENE.axle);
        assert.ok(Math.abs(feet[k].x - axle.x) < 1e-6, key);
      });
    }
  }
});

test('on flat ground the feet stay on the ground and the axles do not stay level', () => {
  const seen = [];
  for (let distance = 0; distance < 2; distance += 0.2) {
    const arcs = show('square', true, distance);
    for (const foot of arcs.filter((a) => a.r === 6)) assert.ok(Math.abs(foot.y - SCENE.axle - SCENE.scale) < 0.1);
    seen.push(arcs.find((a) => a.r === 8).y);
  }
  assert.ok(Math.max(...seen) - Math.min(...seen) > 20);
});

test('a ring marks a corner caught in the road, and only then', () => {
  const road = roadFor(wheelOf('triangle'));
  assert.ok(show('triangle', false, road.x[336]).some((a) => a.r === 17));
  assert.ok(show('square', false, 0.3).every((a) => a.r !== 17));
});

test('a square lies on a corner just after it leaves its side', () => {
  const square = wheelOf('square');
  for (const samples of [3, 3.4]) {
    assert.ok(Math.abs(lowest(square, samples * STEP) - (N / 8 - samples) * STEP) < 1e-9);
    assert.ok(Math.abs(lowest(square, -samples * STEP) - (samples - N / 8) * STEP) < 1e-9);
  }
});

test('the pictures on the buttons are drawn from real numbers', () => {
  for (const key of Object.keys(WHEELS)) {
    const svg = thumbnail(wheelOf(key), roadFor(wheelOf(key)));
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
});

test('a spoke is drawn where the pointer has to go to find it', () => {
  const spokes = Array.from({ length: 24 }, (_, k) => 0.5 + k / 24);
  const { ctx, arcs } = recorder();
  drawBench(ctx, wheelOf('round'), spokes, 5, COLOURS.dark);
  const ends = arcs.slice(1).map(({ args: [x, y] }) => onBench(x, y));
  assert.equal(ends.length, 24);
  ends.forEach(({ angle, radius }, k) => {
    assert.ok(Math.abs(radius - spokes[k]) < 1e-9);
    assert.ok(Math.abs(Math.sin(angle) - Math.sin((k * Math.PI) / 12)) < 1e-9);
    assert.ok(Math.abs(Math.cos(angle) - Math.cos((k * Math.PI) / 12)) < 1e-9);
  });
  assert.equal(arcs[0].args[2], BENCH.scale);
});
