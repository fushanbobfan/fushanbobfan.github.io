import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HIT, PLACE, RISE, TALL, eyeAt, smear, spread, standing, trace, widthIn } from '../src/optics.js';

const near = (a, b, within = 1e-9) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
const eye = eyeAt(PLACE);
const spots = [];
for (const radius of [1.5, 2.4, 3.3]) {
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) spots.push([i / 8, (j / 8) * RISE, radius]);
}
const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

test('light takes a path no neighbouring path is shorter or longer than', () => {
  // Fermat's principle knows nothing of the reflection formula, so it checks it.
  for (const [u, v, radius] of spots) {
    const { x, y, turned } = smear(u, v, radius);
    const length = (angle, z) => {
      const q = [radius * Math.cos(angle), radius * Math.sin(angle), z];
      return distance(eye, q) + distance(q, [x, y, 0]);
    };
    const angle = Math.atan2(turned[1], turned[0]);
    near(Math.hypot(turned[0], turned[1]), radius);
    const h = 1e-4;
    near((length(angle + h, turned[2]) - length(angle - h, turned[2])) / (2 * h), 0, 1e-6);
    near((length(angle, turned[2] + h) - length(angle, turned[2] - h)) / (2 * h), 0, 1e-6);
  }
});

test('the mirror is met on the straight line from the eye to the picture', () => {
  for (const [u, v, radius] of spots) {
    const { turned } = smear(u, v, radius);
    const p = standing(u, v, radius);
    near(distance(eye, turned) + distance(turned, p), distance(eye, p), 1e-9);
    assert.ok(turned[2] > 0 && turned[2] < TALL);
  }
});

test('the smear is the same on both sides, and the top of the picture lands furthest out', () => {
  for (const [u, v, radius] of spots) {
    const [one, other] = [smear(u, v, radius), smear(1 - u, v, radius)];
    near(one.x, -other.x);
    near(one.y, other.y);
    if (v > 0) {
      const lower = smear(u, v - RISE / 8, radius);
      assert.ok(Math.hypot(one.x, one.y) > Math.hypot(lower.x, lower.y));
    }
  }
});

test('a flat stretch of mirror would only flip the picture', () => {
  // Along the middle line the mirror acts as a flat one touching its front.
  const radius = 3;
  const [, , z] = standing(0.5, 1, radius);
  const { x, y, turned } = smear(0.5, 1, radius);
  near(x, 0);
  near(turned[1], -radius);
  const slope = (PLACE.high - z) / PLACE.far;
  near(y, -radius - turned[2] / slope);
});

test('nothing of the smear lies under the mirror or off the sheet', () => {
  for (const [u, v, radius] of spots) {
    const { x, y } = smear(u, v, radius);
    assert.ok(Math.hypot(x, y) > radius);
    assert.ok(Math.abs(x) < 13.5 && y > -15.2 && y < 3.8, `${x}, ${y}`);
  }
});

test('looking past the mirror, at its lid and at the wall', () => {
  const look = (to, from = eye) => trace(from, to.map((c, i) => c - from[i]), 3);
  const past = look([8, 2, 0]);
  assert.equal(past.hit, HIT.SHEET);
  near(past.x, 8);
  near(past.y, 2);
  assert.equal(look([0, 0, TALL]).hit, HIT.LID);
  assert.equal(look([1, -2.5, TALL]).hit, HIT.LID);
  assert.equal(look([0, 0, 1]).hit, HIT.MIRROR);
  // Over the top of the mirror and down behind it.
  assert.equal(look([0, 30, 0]).hit, HIT.SHEET);
  assert.equal(look([0, 15, 0]).hit, HIT.LID);
  assert.equal(look([30, 0, 50]).hit, HIT.WALL);
  // With one's back to the mirror it is not there.
  assert.equal(trace(eye, [0, -1, -1], 3).hit, HIT.SHEET);
});

test('the top edge is stretched the most', () => {
  for (const radius of [1.5, 3.3]) {
    assert.ok(spread(RISE, radius) > spread(0, radius));
    assert.ok(spread(0, radius) > widthIn(radius));
  }
});

test('without a mirror every line of sight goes straight to the paper', () => {
  for (const [x, y] of [[0, 0], [0.1, 0], [-3, 7], [0, 20]]) {
    const met = trace(eye, [x - eye[0], y - eye[1], -eye[2]], 0);
    assert.equal(met.hit, HIT.SHEET);
    near(met.x, x);
    near(met.y, y);
  }
});

test('walking to the right leads to the right', () => {
  const [x, y, z] = eyeAt({ turn: 90, far: 30, high: 20 });
  near(x, 30);
  near(y, 0);
  near(z, 20);
  assert.ok(eyeAt({ turn: 0, far: 30, high: 20 })[1] < 0);
});
