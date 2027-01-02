import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULE, SLOPE, gear } from '../src/gear.js';
import { across, couple, cycle, play, rest } from '../src/mesh.js';

const mesh = (a, b, shape, apart = 0) => couple(gear(a, shape), gear(b, shape), apart);
const SIZES = [[12, 12], [12, 40], [40, 12], [17, 29], [40, 40]];

// How many pairs of curved teeth touch on average, from the length of the line they touch along.
function overlap({ left, right, distance }) {
  const lean = Math.acos((left.base + right.base) / distance);
  const along = (wheel) => Math.sqrt(wheel.tip ** 2 - wheel.base ** 2);
  return (along(left) + along(right) - distance * Math.sin(lean)) / (Math.PI * MODULE * Math.cos(SLOPE));
}

test('curved teeth turn the right wheel evenly, also when the wheels are moved apart', () => {
  for (const [a, b] of SIZES) {
    for (const apart of [0, 1.5, 3]) {
      const pushed = cycle(mesh(a, b, 'curved', apart), 90).map((p) => p.pushed - (p.turned * a) / b);
      assert.ok(Math.max(...pushed) - Math.min(...pushed) < 1e-9, `${a} ${b} ${apart}`);
    }
  }
});

test('they touch on one straight line that grazes both base circles', () => {
  for (const [a, b] of SIZES) {
    const wheels = mesh(a, b, 'curved', 2);
    const lean = Math.acos((wheels.left.base + wheels.right.base) / wheels.distance);
    for (const { pair } of cycle(wheels, 30)) {
      const [x, y] = [pair.r * Math.cos(pair.angle), pair.r * Math.sin(pair.angle)];
      assert.ok(Math.abs(x * Math.cos(lean) - y * Math.sin(lean) - wheels.left.base) < 1e-4, `${a} ${b}`);
    }
  }
});

test('the next pair touches before the last one lets go, for as long as the formula says', () => {
  for (const [a, b] of SIZES) {
    for (const apart of [0, 2]) {
      const wheels = mesh(a, b, 'curved', apart);
      const turns = cycle(wheels, 400);
      const mean = turns.reduce((sum, p) => sum + p.count, 0) / turns.length;
      assert.ok(Math.abs(mean - overlap(wheels)) < 0.01, `${a} ${b} ${apart}: ${mean} ${overlap(wheels)}`);
    }
  }
});

test('moved too far apart, curved teeth jerk as well', () => {
  const wheels = mesh(12, 12, 'curved', 6);
  assert.ok(overlap(wheels) < 1);
  const speeds = cycle(wheels).map((p) => p.speed);
  assert.ok(Math.min(...speeds) < 0.95 && Math.max(...speeds) > 1.05);
});

test('straight teeth change the speed at every tooth, but not the average', () => {
  for (const shape of ['wedge', 'peg']) {
    for (const [a, b] of SIZES) {
      const wheels = mesh(a, b, shape);
      const speeds = cycle(wheels).map((p) => p.speed);
      assert.ok(Math.min(...speeds) < 0.99 && Math.max(...speeds) > 1.01, `${shape} ${a} ${b}`);
      const round = rest(wheels, 2 * Math.PI).pushed - rest(wheels, 0).pushed;
      assert.ok(Math.abs(round - (2 * Math.PI * a) / b) < 1e-9);
    }
  }
});

test('the wheels never jam, and no tooth ever enters another', () => {
  for (const shape of ['curved', 'wedge', 'peg']) {
    for (const a of [12, 13, 20, 40]) {
      for (const b of [12, 17, 40]) {
        for (const apart of [0, 5, 10]) {
          const wheels = mesh(a, b, shape, apart);
          const { left, right, distance } = wheels;
          for (const { turned, pushed } of cycle(wheels, 24)) {
            assert.ok(play(wheels, turned) > 0, `${shape} ${a} ${b} ${apart}`);
            for (let i = -2; i <= 2; i += 1) {
              for (const side of [1, -1]) {
                for (let r = left.root; r <= left.tip; r += 1) {
                  const [far, up] = across(distance, r, turned + i * left.step + side * left.half(r));
                  if (far > right.tip) continue;
                  const off = (up - pushed) / right.step - 0.5;
                  const inside = right.half(far) - Math.abs(off - Math.round(off)) * right.step;
                  assert.ok(far > right.root && inside < 1e-7, `${shape} ${a} ${b} ${apart} ${inside}`);
                }
              }
            }
          }
        }
      }
    }
  }
});

test('the string runs from the left drum to the right one', () => {
  const wheels = mesh(20, 30, 'curved');
  const carried = cycle(wheels, 50).filter((p) => p.count === 1);
  const [now, later] = [carried.at(-2), carried.at(-1)];
  assert.equal(now.pair.i, later.pair.i);
  assert.ok(later.pair.r * Math.cos(later.pair.angle) > now.pair.r * Math.cos(now.pair.angle));
});
