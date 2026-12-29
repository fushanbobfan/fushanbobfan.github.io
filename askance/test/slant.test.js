import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AWAY, CARD, STANDS, corners, endOf, framing, lay, lengthOf } from '../src/slant.js';
import { RISE, eyeAt } from '../src/optics.js';
import { looking } from '../src/view.js';

const near = (a, b, within = 1e-9) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

test('from the right place every spot hides behind the one it stands for', () => {
  for (const high of [18, 25, 45]) {
    const camera = looking(eyeAt({ turn: 0, far: AWAY, high }), { aim: [0, 0, 5], across: 20 }, 800, 600);
    for (const u of [0, 0.3, 1]) {
      for (const v of [0, 0.5, 1, RISE]) {
        const lying = camera.place([...lay(u, v, high), 0]);
        const standing = camera.place([(u - 0.5) * CARD, 0, v * CARD]);
        near(lying[0], standing[0], 1e-6);
        near(lying[1], standing[1], 1e-6);
      }
    }
  }
});

test('an eye straight in front but higher sees the same card, only taller', () => {
  const camera = looking(eyeAt({ turn: 0, far: AWAY, high: 40 }), { aim: [0, 0, 5], across: 20 }, 800, 600);
  const lying = camera.place([...lay(0.2, 1, 25), 0]);
  const standing = camera.place([-0.3 * CARD, 0, (CARD * 40) / 25]);
  near(lying[0], standing[0], 1e-6);
  near(lying[1], standing[1], 1e-6);
});

test('the foot of the picture stays where it is, and a lower eye makes it longer', () => {
  assert.deepEqual(lay(0.5, 0, 25), [0, 0]);
  near(lay(1, 0, 25)[0], CARD / 2);
  // Similar triangles: the eye drops `high` over AWAY + length, the picture STANDS over length.
  for (const high of [18, 25, 45]) near(high / (AWAY + lengthOf(high)), STANDS / lengthOf(high));
  assert.ok(lengthOf(18) > lengthOf(25));
  near(endOf(25), corners(25)[2][0] - corners(25)[3][0]);
});

test('the whole paper is in sight from anywhere, and fills a good part of the view', () => {
  for (const drawn of [18, 25, 45]) {
    for (const turn of [-90, -40, 0, 20, 90]) {
      for (const high of [10, 25, 60]) {
        const viewer = { turn, far: AWAY, high };
        const camera = looking(eyeAt(viewer), framing(viewer, drawn, looking, 800, 600), 800, 600);
        const seen = corners(drawn).map((corner) => camera.place([...corner, 0]));
        for (const [x, y] of seen) assert.ok(x > 0 && x < 800 && y > 0 && y < 600);
        assert.ok(seen.some(([x, y]) => Math.max(Math.abs(x / 800 - 0.5), Math.abs(y / 600 - 0.5)) > 0.39));
      }
    }
  }
});
