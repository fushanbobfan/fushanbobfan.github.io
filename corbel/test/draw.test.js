import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOURS, SCENE, YARD, brickAt, drawFall, drawPile, drawStack, heightOf, pileAt, placing } from '../src/draw.js';
import { bestLean, middles, reachOf, seams } from '../src/stack.js';
import { THICK } from '../src/fall.js';
import { PILES } from '../src/pile.js';
import { carry } from '../src/balance.js';

function recorder() {
  const seen = { dots: [], bricks: [], words: [], moves: [] };
  seen.boxes = 0;
  let origin = [0, 0];
  const calls = {
    arc: (x, y, r) => seen.dots.push({ x, y, r }),
    translate: (x, y) => { origin = [x, y]; },
    fillRect: (x, y, w, h) => { if (x < 0) seen.bricks.push({ x: origin[0], y: origin[1], w, h, fill: ctx.fillStyle }); },
    strokeRect: (x) => { if (x > 0) seen.boxes += 1; },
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

test('a pile that stands shows its pushes, and one that cannot shows its trouble', () => {
  const picture = (key, extra) => {
    const { ctx, seen } = recorder();
    const { bricks } = PILES[key];
    drawPile(ctx, { bricks, ...carry(bricks), chosen: 0, ...extra }, COLOURS.light);
    return seen;
  };
  const two = picture('two');
  assert.equal(two.bricks.length, 3);
  assert.equal(two.boxes, 0);
  // Three bricks press on the edge of the table, one on each end of the lowest brick.
  const big = two.dots.find(({ r }) => Math.abs(r - 5.5 * Math.sqrt(3)) < 1e-3);
  assert.ok(Math.abs(big.x - SCENE.edge) < 1e-9);
  assert.equal(two.dots.length, 3);
  const triangle = picture('triangle');
  assert.equal(triangle.dots.length, 0);
  assert.ok(triangle.boxes > 0);
  assert.equal(picture('two', { lifted: { x: 1, y: 1 } }).bricks.length, 4);
});

test('the largest pile fits the picture, and a point finds its brick', () => {
  const { bricks } = PILES.diamond;
  bricks.forEach(({ x, row }, i) => {
    const [px, py] = [YARD.px(x), YARD.py((row + 0.5) * THICK)];
    assert.ok(px - YARD.scale / 2 > 0 && py > 40);
    assert.equal(pileAt(bricks, px, py), i);
  });
  assert.equal(pileAt(bricks, 990, 30), -1);
});

test('pushes that meet at one point make one dot', () => {
  const { bricks } = PILES.diamond;
  const { ctx, seen } = recorder();
  const weighed = carry(bricks);
  drawPile(ctx, { bricks, ...weighed, chosen: 0 }, COLOURS.light);
  seen.dots.forEach((a, i) => seen.dots.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 5)));
  const area = seen.dots.reduce((sum, { r }) => sum + (r / 5.5) ** 2, 0);
  assert.ok(Math.abs(area - weighed.pushes.reduce((sum, { size }) => sum + size, 0)) < 0.05);
});
