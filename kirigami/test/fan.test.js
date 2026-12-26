import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crease, fan, seen } from '../src/fan.js';
import { wedgeAngle, layers, place } from '../src/sheet.js';
import { toPacket, PACKET } from '../src/draw.js';

const ARMS = [4, 5, 6, 8];
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

test('no layer stretches or bends while the fan opens', () => {
  for (const arms of ARMS) {
    for (let share = 0; share <= 1; share += 0.125) {
      for (let k = 0; k < layers(arms); k++) {
        const [p, q] = [crease(k, arms, share), crease(k + 1, arms, share)];
        near(Math.hypot(p.x, p.y, p.z), 1, 'length');
        near(p.x * q.x + p.y * q.y + p.z * q.z, Math.cos(wedgeAngle(arms)), 'angle');
      }
    }
  }
});

test('open, the last crease meets the first and every layer lies where the flat sheet has it', () => {
  for (const arms of ARMS) {
    const [first, last] = [crease(0, arms, 1), crease(layers(arms), arms, 1)];
    near(first.x, last.x, 'x');
    near(first.y, last.y, 'y');
    near(first.z, 0, 'z');
    const p = { x: 0.7, y: 0.2 };
    const shown = fan(arms, 1).map(({ u, v }) => [p.x * u.x + p.y * v.x, p.x * u.y + p.y * v.y]);
    for (let k = 0; k < layers(arms); k++) {
      const flat = place(p, k, arms);
      // The flat sheet is drawn with its first arm, along x, pointing up.
      assert.ok(shown.some(([x, y]) => Math.hypot(x + flat.y, y - flat.x) < 1e-9), `layer ${k} of ${arms} arms`);
    }
  }
});

test('shut, every layer looks like the packet in the hand', () => {
  for (const arms of ARMS) {
    const p = { x: 600, y: 90 };
    const hand = toPacket(p, arms);
    for (const { u, v, slant } of fan(arms, 0)) {
      near(PACKET.tip.x + PACKET.scale * (p.x * u.x + p.y * v.x), hand.x, 'x');
      near(PACKET.tip.y - PACKET.scale * (p.x * u.y + p.y * v.y), hand.y, 'y');
      assert.ok(slant < 1e-6);
    }
  }
});

test('depth grows towards the viewer', () => {
  // Right, up and nearer make a right-handed set of axes at every moment.
  for (const share of [0, 0.3, 0.7, 1]) {
    const [x, y, z] = [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }].map((axis) => seen(axis, share));
    near(x.x * z.depth - x.depth * z.x, 1, 'handedness');
    near(y.y, 1, 'up');
  }
});

test('layers come farthest first', () => {
  const depths = fan(6, 0.4).map((layer) => layer.depth);
  assert.deepEqual(depths, [...depths].sort((a, b) => a - b));
});
