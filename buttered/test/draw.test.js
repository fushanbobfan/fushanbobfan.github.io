import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landing, tip } from '../src/fall.js';
import { COLOURS, SCENE, drawFall, settle, slice } from '../src/draw.js';

// A canvas that remembers where the corners of the slices went, and how many lines the wall took.
function canvas() {
  const ends = [];
  let at = null;
  let turned = 0;
  let lines = 0;
  const does = {
    translate: (...to) => { at = to; },
    rotate: (turn) => { turned = turn; },
    restore: () => { at = null; },
    lineTo: () => { lines += 1; if (lines > 9999) throw new Error('endless wall'); },
    fillRect: (x, y, w, h) => {
      if (!at) return;
      for (const along of [x, x + w]) {
        for (const up of [y, y + h]) ends.push([at[0] + along * Math.cos(turned) - up * Math.sin(turned), at[1] + along * Math.sin(turned) + up * Math.cos(turned)]);
      }
    },
  };
  return { ctx: new Proxy({}, { get: (_, name) => does[name] ?? (() => {}), set: () => true }), ends };
}

test('the slice ends flat on the floor on the side that the landing names', () => {
  for (const height of [0.2, 0.45, 0.75, 1.5, 3]) {
    const tipped = tip({ size: 0.1, out: 0.01, rub: 0.25 });
    const spot = landing(tipped, height);
    const end = settle(spot, tipped.half, height, 1);
    assert.ok(Math.abs(Math.sin(end.turn)) < 1e-9);
    assert.ok(Math.abs(end.y - height) < 1e-9);
    assert.equal(Math.sign(Math.cos(end.turn)), Math.sign(Math.cos(spot.turn)));
  }
});

test('the landing does not jump', () => {
  const tipped = tip({ size: 0.1, out: 0.005, rub: 0.25 });
  const spot = landing(tipped, 0.75);
  const [before, after] = [-1e-6, 1e-6].map((by) => slice(tipped, spot, 0.75, spot.time + by));
  assert.ok(Math.abs(before.y - after.y) < 1e-4);
  assert.ok(Math.abs(before.turn - after.turn) < 1e-4);
});

test('the whole slice stays in the picture, for every setting', () => {
  for (const height of [0.05, 0.2, 0.75, 3]) {
    for (const size of [0.02, 0.04, 0.1, 0.2]) {
      for (const part of [0.01, 0.1, 0.4]) {
        for (const speed of [0, 0.05, 0.5, 2]) {
          for (const rub of [0.1, 0.8]) {
            const tipped = tip({ size, out: part * size, speed, rub });
            const { ctx, ends } = canvas();
            drawFall(ctx, { tipped, height, time: 9 }, COLOURS.light);
            assert.ok(ends.length > 0);
            for (const [x, y] of ends) assert.ok(x > 0 && x < SCENE.width && y > 0 && y < SCENE.height, `${[height, size, part, speed, rub]}: ${x} ${y}`);
          }
        }
      }
    }
  }
});
