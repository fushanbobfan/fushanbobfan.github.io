import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOURS, SCENE, brickAt, drawFall, drawStack, heightOf, placing } from '../src/draw.js';
import { bestLean, middles, reachOf, seams } from '../src/stack.js';
import { THICK } from '../src/fall.js';

function recorder() {
  const seen = { dots: [], bricks: [], words: [], moves: [] };
  let origin = [0, 0];
  const calls = {
    arc: (x, y, r) => seen.dots.push({ x, y, r }),
    translate: (x, y) => { origin = [x, y]; },
    fillRect: (x, y, w, h) => { if (x < 0) seen.bricks.push({ x: origin[0], y: origin[1], w, h, fill: ctx.fillStyle }); },
    fillText: (text) => seen.words.push(text),
    moveTo: (x, y) => seen.moves.push([x, y]),
  };
  const ctx = new Proxy({}, {
    get: (own, name) => own[name] ?? calls[name] ?? (() => {}),
    set: (own, name, value) => { own[name] = value; return true; },
  });
  return { ctx, seen };
}
const show = (steps, chosen = 0) => {
  const { ctx, seen } = recorder();
  drawStack(ctx, { xs: middles(steps), found: seams(steps), reach: reachOf(steps), chosen }, COLOURS.light);
  return seen;
};

test('the best lean has every dot over the edge of what holds it', () => {
  const steps = bestLean(6);
  const { dots, bricks } = show(steps);
  dots.forEach((dot, k) => {
    const edge = k < 5 ? bricks[k + 1].x + bricks[k + 1].w / 2 : SCENE.edge;
    assert.ok(Math.abs(dot.x - edge) < 1e-6);
    assert.ok(Math.abs(dot.y - (bricks[k].y + bricks[k].h / 2)) < 1e-6);
  });
});

test('the tallest and the longest stack stay in the picture', () => {
  for (const rows of [1, 4, 20]) {
    const { bricks } = show(bestLean(rows));
    for (const { x, y, w, h } of bricks) {
      assert.ok(x - w / 2 > 0 && x + w / 2 < SCENE.width - 50);
      assert.ok(y - h / 2 > 30 && y + h / 2 < SCENE.floor);
    }
  }
});

test('the reach is written beside its line, and left out when there is none', () => {
  assert.deepEqual(show(bestLean(4)).words, ['1.04']);
  assert.deepEqual(show([0, 0, -0.2]).words, []);
});

test('a point finds its brick, just above and below the stack too', () => {
  const xs = middles(bestLean(5));
  const place = placing(5);
  xs.forEach((x, k) => {
    for (const [dx, dy] of [[0, 0], [0.45, 0.4], [-0.45, -0.4]]) {
      assert.equal(brickAt(xs, place.px(x + dx), place.py(heightOf(k, 5) + dy * THICK)), k);
    }
  });
  assert.equal(brickAt(xs, place.px(xs[0]), place.py(5.4 * THICK)), 0);
  assert.equal(brickAt(xs, place.px(xs[0]), place.py(8 * THICK)), -1);
  assert.equal(brickAt(xs, place.px(3), place.py(heightOf(0, 5))), -1);
});

test('fallen bricks are drawn where they lie, the chosen one marked', () => {
  const { ctx, seen } = recorder();
  drawFall(ctx, [{ x: 1, y: -1, angle: 2 }, { x: -0.5, y: 0.11, angle: 0 }], 1, COLOURS.dark);
  const place = placing(2);
  assert.ok(Math.abs(seen.bricks[0].x - place.px(1)) < 1e-9 && Math.abs(seen.bricks[0].y - place.py(-1)) < 1e-9);
  assert.equal(seen.bricks[1].fill, COLOURS.dark.chosen);
});
