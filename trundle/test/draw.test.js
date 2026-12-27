import { test } from 'node:test';
import assert from 'node:assert/strict';
import { N, STEP, WHEELS, wheelOf } from '../src/wheel.js';
import { flatFor, roadFor } from '../src/road.js';
import { follow, partnerFor } from '../src/gears.js';
import { ROADS, wheelFor } from '../src/shapes.js';
import { BENCH, CHART, COLOURS, MESH, SCENE, drawBench, drawMesh, drawScene, drawSpeeds, lowest, onBench, stretch, thumbnail } from '../src/draw.js';

// Records the circles, paths and moves of the origin, with the style in force at the time.
function recorder() {
  const seen = { arcs: [], paths: [], origins: [] };
  const calls = {
    arc: (x, y, r) => seen.arcs.push({ x, y, r }),
    beginPath: () => seen.paths.push([]),
    moveTo: (x, y) => seen.paths.at(-1).push({ x, y }),
    lineTo: (x, y) => seen.paths.at(-1).push({ x, y }),
    translate: (x, y) => seen.origins.push({ x, y }),
  };
  const ctx = new Proxy({}, {
    get: (own, name) => own[name] ?? calls[name] ?? (() => {}),
    set: (own, name, value) => { own[name] = value; return true; },
  });
  return { ctx, seen };
}
function show(key, flat, distance, collides = key === 'triangle') {
  const wheel = typeof key === 'string' ? wheelOf(key) : key;
  const { ctx, seen } = recorder();
  drawScene(ctx, { wheel, road: flat ? flatFor(wheel) : roadFor(wheel), flat, distance, collides }, COLOURS.light);
  const of = (r) => seen.arcs.filter((arc) => arc.r === r);
  return { ground: seen.paths[0], paths: seen.paths, glass: seen.origins[0], feet: of(6), axles: of(8), rings: of(17) };
}
const heightOf = (line, x) => {
  const k = line.findIndex((p, i) => i > 0 && p.x >= x);
  const [a, b] = [line[k - 1], line[k]];
  return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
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

test('on its own road each foot is straight below its axle and on the road as drawn', () => {
  for (const key of Object.keys(WHEELS)) {
    for (const distance of [0, 0.4, 2.9, -7.7]) {
      const { ground, feet, axles } = show(key, false, distance);
      assert.equal(feet.length, 2);
      axles.forEach((axle, k) => {
        assert.equal(axle.y, SCENE.axle);
        assert.ok(Math.abs(feet[k].x - axle.x) < 1e-6, key);
        assert.ok(Math.abs(feet[k].y - heightOf(ground, feet[k].x)) < 0.05, key);
      });
    }
  }
});

test('the wheels turn clockwise as the cart goes to the right', () => {
  const spokes = (distance) => {
    const { paths, axles } = show('square', false, distance);
    return paths.filter((p) => p.length === 2 && p[0].x === axles[0].x && p[0].y === axles[0].y).slice(0, 4)
      .map(([hub, end]) => Math.atan2(end.y - hub.y, end.x - hub.x));
  };
  const [before, after] = [spokes(1), spokes(1.1)];
  assert.equal(before.length, 4);
  // Canvas angles grow clockwise.
  before.forEach((angle, k) => assert.ok(Math.sin(after[k] - angle) > 0.05));
});

test('on flat ground the feet stay on it, the cart rocks and the glass stays in the picture', () => {
  for (const key of Object.keys(WHEELS)) {
    let tilt = 0;
    for (let distance = 0; distance < 6.4; distance += 0.1) {
      const { feet, axles: [back, front], glass } = show(key, true, distance);
      for (const foot of feet) assert.ok(Math.abs(foot.y - SCENE.level) < 0.1, key);
      tilt = Math.max(tilt, Math.abs(Math.atan2(front.y - back.y, front.x - back.x)));
      assert.ok(glass.y > 50, `${key} ${distance} ${glass.y}`);
    }
    assert.ok(key === 'round' ? tilt < 1e-4 : tilt > 0.02, `${key} ${tilt}`);
  }
});

test('wheels with one far-off end stay in the picture, and so does their glass', () => {
  for (const shape of Object.keys(ROADS)) {
    const wheel = wheelFor(shape, 1, 0.4);
    for (const flat of [false, true]) {
      const { length } = flat ? flatFor(wheel) : roadFor(wheel);
      for (let k = 0; k < 24; k += 1) {
        const { glass, paths, feet } = show(wheel, flat, (k * length) / 24, false);
        assert.ok(glass.y > 48, `${shape} ${flat} ${k}: ${glass.y}`);
        for (const rim of paths.filter((p) => p.length === N / 2)) assert.ok(rim.every((p) => p.y > 0 && p.y < SCENE.height), shape);
        assert.equal(feet.length, 2);
      }
    }
  }
});

test('a ring marks a corner while it is caught in the road, and not otherwise', () => {
  const { x } = roadFor(wheelOf('triangle'));
  const [ring] = show('triangle', false, x[336]).rings;
  assert.ok(Math.abs(ring.x - SCENE.width / 2 + (SCENE.base / 2) * SCENE.scale) < SCENE.scale);
  // With a corner at the bottom of its dip, the back wheel is clear of the road.
  assert.ok(show('triangle', false, x[240]).rings.every((r) => r.x > SCENE.width / 2));
  assert.equal(show('square', false, 0.3, true).rings.length, 0);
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
  const { ctx, seen: { arcs } } = recorder();
  drawBench(ctx, wheelOf('round'), spokes, 5, COLOURS.dark);
  const ends = arcs.slice(1).map(({ x, y }) => onBench(x, y));
  assert.equal(ends.length, 24);
  ends.forEach(({ angle, radius }, k) => {
    assert.ok(Math.abs(radius - spokes[k]) < 1e-9);
    assert.ok(Math.abs(Math.sin(angle) - Math.sin((k * Math.PI) / 12)) < 1e-9);
    assert.ok(Math.abs(Math.cos(angle) - Math.cos((k * Math.PI) / 12)) < 1e-9);
  });
  assert.equal(arcs[0].r, BENCH.scale);
});

test('the two rims are drawn touching on the line between the axles, inside the picture', () => {
  for (const [key, laps] of [['square', 1], ['focus', 1], ['clover', 2], ['offset', 3]]) {
    const pair = partnerFor(wheelOf(key), laps);
    for (const angle of [0, 1.3, 4.4]) {
      const { ctx, seen } = recorder();
      drawMesh(ctx, pair, angle, false, COLOURS.light);
      const rims = seen.paths.filter((p) => p.length >= N);
      assert.equal(rims.length, 2);
      for (const p of rims.flat()) assert.ok(p.x > 0 && p.x < MESH.width && p.y > 0 && p.y < MESH.height, key);
      const [left, right, meet] = seen.arcs;
      const [other, own] = rims;
      const reach = (rim, side) => Math.min(...rim.filter((p) => Math.abs(p.x - side.x) > 1).map((p) => Math.hypot(p.x - meet.x, p.y - meet.y)));
      assert.ok(reach(own, left) < 1, `${key} ${angle}`);
      assert.ok(reach(other, right) < 1, `${key} ${angle}`);
    }
  }
});

test('the wheel turns one way and its partner the other', () => {
  const pair = partnerFor(wheelOf('square'), 2);
  const first = (angle) => {
    const { ctx, seen } = recorder();
    drawMesh(ctx, pair, angle, false, COLOURS.light);
    const [other, own] = seen.paths.filter((p) => p.length >= N);
    return [own, other].map((rim, k) => Math.atan2(rim[100].y - seen.arcs[k].y, rim[100].x - seen.arcs[k].x));
  };
  const [before, after] = [first(1), first(1.1)];
  assert.ok(Math.abs(Math.sin(after[0] - before[0]) + Math.sin(0.1)) < 1e-9);
  assert.ok(Math.abs(Math.sin(after[1] - before[1]) - Math.sin(follow(pair, 1.1) - follow(pair, 1))) < 1e-9);
});

test('a ring marks the corner that is caught in the partner, and goes when it is free', () => {
  const pair = partnerFor(wheelOf('triangle'), 1);
  const rings = (angle) => {
    const { ctx, seen } = recorder();
    drawMesh(ctx, pair, angle, true, COLOURS.light);
    return { found: seen.arcs.filter((a) => a.r === 17), own: seen.paths.filter((p) => p.length >= N)[1] };
  };
  const { found: [ring], own } = rings(208 * STEP);
  assert.ok(Math.hypot(ring.x - own[N / 6].x, ring.y - own[N / 6].y) < 1e-6);
  assert.equal(rings(0).found.length, 0);
});

test('the chart keeps its curve and dot inside the axes', () => {
  const { ctx, seen } = recorder();
  drawSpeeds(ctx, partnerFor(wheelOf('focus'), 1), 2, COLOURS.light);
  const curve = seen.paths.find((p) => p.length > 100);
  for (const p of [...curve, seen.arcs[0]]) {
    assert.ok(p.x >= CHART.left && p.x <= CHART.width - CHART.right);
    assert.ok(p.y >= CHART.top && p.y <= CHART.height - CHART.bottom);
  }
  assert.ok(Math.abs(seen.arcs[0].y - heightOf(curve, seen.arcs[0].x)) < 0.5);
});
