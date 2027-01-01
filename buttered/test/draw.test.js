import { test } from 'node:test';
import assert from 'node:assert/strict';
import { landing, tip } from '../src/fall.js';
import { COLOURS, SCENE, drawFall, scaleFor, settle, slice } from '../src/draw.js';

// A canvas that remembers where the slices went.
function canvas() {
  const moves = [];
  const ctx = new Proxy({}, { get: (_, name) => (...args) => { if (name === 'translate') moves.push(args); }, set: () => true });
  return { ctx, moves };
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

test('the whole fall stays in the picture', () => {
  for (const height of [0.2, 0.75, 3]) {
    for (const speed of [0, 0.5, 2]) {
      const tipped = tip({ size: 0.1, out: 0.005, speed, rub: 0.25 });
      const { ctx, moves } = canvas();
      drawFall(ctx, { tipped, height, time: 9 }, COLOURS.light);
      assert.ok(moves.length > 3);
      for (const [x, y] of moves) {
        assert.ok(x > 0 && x < SCENE.width, `${x}`);
        assert.ok(y >= SCENE.top - 1e-9 && y <= SCENE.floor + 1e-9);
      }
    }
  }
  assert.ok(scaleFor(0.75, 0.3) > scaleFor(3, 0.3));
  assert.ok(scaleFor(0.2, 0.3) > scaleFor(0.2, 0.5));
});
