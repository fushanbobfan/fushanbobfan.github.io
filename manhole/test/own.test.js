import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evenShape, evenTurns, width } from '../src/shape.js';
import { fromHash, toHash } from '../src/link.js';
import { close, pull, shuffle, star, turnsOf } from '../src/own.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const rods = (joints) => joints.map(([x, y], i) => {
  const [u, v] = joints[(i + 1) % joints.length];
  return Math.hypot(u - x, v - y);
});
function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

test('a star has equal lines, and gives its directions back', () => {
  for (const corners of [3, 5, 7, 9]) {
    const turns = evenTurns(corners);
    rods(star(turns)).forEach((rod) => near(rod, 1));
    const again = turnsOf(star(turns));
    again.forEach((turn, i) => near(turn - again[0], turns[i] - turns[0]));
    near(Math.cos(again[0] - turns[0]), 1);
  }
});

test('a corner goes where it is pulled, if it can, and every line keeps its length', () => {
  for (const corners of [5, 7, 9]) {
    const joints = star(evenTurns(corners));
    const [x, y] = joints[1];
    const moved = pull(joints, 1, [x + 0.03, y - 0.02]);
    near(moved[1][0], x + 0.03);
    near(moved[1][1], y - 0.02);
    rods(moved).forEach((rod) => near(rod, 1));
  }
});

test('a shape at the limit survives its link', () => {
  const random = dice(5);
  for (const corners of [5, 7, 9]) {
    for (let i = 0; i < 150; i += 1) {
      const turns = shuffle(evenTurns(corners), random);
      assert.ok(fromHash(toHash({ kind: 'own', round: 0, turns })), turns.join());
    }
  }
});

test('a blocked corner slides on, and never ends up further from where it is pulled', () => {
  const random = dice(9);
  let slid = 0;
  for (let i = 0; i < 200; i += 1) {
    const joints = star(shuffle(evenTurns(7), random));
    const k = i % 7;
    const angle = 6.28 * random();
    const spot = [joints[k][0] + 0.05 * Math.cos(angle), joints[k][1] + 0.05 * Math.sin(angle)];
    const [x, y] = pull(joints, k, spot)[k];
    assert.ok(Math.hypot(x - spot[0], y - spot[1]) <= 0.05 + 1e-9);
    const [u, v] = [x - joints[k][0], y - joints[k][1]];
    if (Math.abs(u * Math.sin(angle) - v * Math.cos(angle)) > 0.005) slid += 1;
  }
  assert.ok(slid > 10, `${slid}`);
});

test('three corners stay where they are', () => {
  const joints = star(evenTurns(3));
  assert.equal(pull(joints, 0, [5, 5]), joints);
});

test('no pull, however wild, spoils a shape', () => {
  const random = dice(7);
  for (const corners of [5, 7, 9]) {
    let joints = star(evenTurns(corners));
    for (let i = 0; i < 150; i += 1) {
      joints = pull(joints, Math.floor(random() * corners), [4 * random() - 2, 4 * random() - 2]);
      rods(joints).forEach((rod) => near(rod, 1, 1e-8));
      const turns = turnsOf(joints);
      assert.ok(turns);
      if (i % 10) continue;
      for (const round of [0, 0.3]) {
        const shape = evenShape(turns, round);
        near(shape.length, Math.PI, 1e-6);
        for (let way = 0; way < 6.3; way += 0.21) near(width(shape, way), 1, 1e-6);
      }
    }
  }
});

test('all directions but two settle those two', () => {
  const random = dice(3);
  for (const corners of [3, 5, 7, 9]) {
    for (let i = 0; i < 20; i += 1) {
      const turns = shuffle(evenTurns(corners), random);
      const again = close(turns.slice(0, -2));
      assert.ok(again);
      turns.forEach((turn, k) => near(turn, again[k], 1e-6));
    }
  }
  assert.equal(close([0, 0, 0]), null);
  assert.equal(close([0, 3, 6]), null);
});

test('shuffling makes a shape that is not even all round', () => {
  const turns = shuffle(evenTurns(7), dice(11));
  const gaps = turns.slice(1).map((turn, i) => turn - turns[i]);
  assert.ok(Math.max(...gaps) > 1.3 * Math.min(...gaps), gaps.join());
});
