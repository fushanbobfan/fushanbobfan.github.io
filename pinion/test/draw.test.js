import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gear } from '../src/gear.js';
import { couple, cycle } from '../src/mesh.js';
import { GRAPH, SCENE, drums, layout, rim, speedY } from '../src/draw.js';

const SIZES = [[12, 12], [12, 40], [40, 12], [40, 40]];

test('both wheels stay in their part of the picture, clear of the closer look', () => {
  for (const [a, b] of SIZES) {
    for (const apart of [0, 10]) {
      const mesh = couple(gear(a, 'curved'), gear(b, 'curved'), apart);
      const { scale, x, y } = layout(mesh);
      const points = [...rim(mesh.left, 0.1), ...rim(mesh.right, 0.1, mesh.distance, true)];
      for (const [px, py] of points) {
        assert.ok(x + px * scale >= SCENE.margin - 1e-9 && x + px * scale <= SCENE.lens.x - SCENE.lens.r);
        assert.ok(y - py * scale >= SCENE.margin - 1e-9 && y - py * scale <= SCENE.height - SCENE.margin + 1e-9);
      }
    }
  }
});

test('the string leaves both drums without a bend, and the teeth touch on it', () => {
  for (const [a, b] of SIZES) {
    const mesh = couple(gear(a, 'curved'), gear(b, 'curved'), 2);
    const { from, to } = drums(mesh);
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    assert.ok(Math.abs(Math.hypot(...from) - mesh.left.base) < 1e-9);
    assert.ok(Math.abs(Math.hypot(to[0] - mesh.distance, to[1]) - mesh.right.base) < 1e-9);
    assert.ok(Math.abs(from[0] * dx + from[1] * dy) < 1e-6);
    assert.ok(Math.abs((to[0] - mesh.distance) * dx + to[1] * dy) < 1e-6);
    for (const { pair } of cycle(mesh, 20)) {
      const [x, y] = [pair.r * Math.cos(pair.angle) - from[0], pair.r * Math.sin(pair.angle) - from[1]];
      assert.ok(Math.abs(x * dy - y * dx) / Math.hypot(dx, dy) < 1e-4);
      assert.ok(x > 0 && x < dx);
    }
  }
});

test('no speed falls off the graph', () => {
  for (const shape of ['curved', 'wedge', 'peg']) {
    for (const a of [12, 20, 32, 40]) {
      for (const b of [12, 20, 32, 40]) {
        for (const apart of [0, 5, 10]) {
          for (const { speed } of cycle(couple(gear(a, shape), gear(b, shape), apart), 40)) {
            if (speed !== null) assert.ok(speed > GRAPH.low && speed < GRAPH.high, `${shape} ${a} ${b} ${apart} ${speed}`);
          }
        }
      }
    }
  }
  assert.ok(speedY(2) < speedY(1) && speedY(1) < speedY(0.5));
});
