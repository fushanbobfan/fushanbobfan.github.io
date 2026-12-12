import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawChain, drawPull } from '../src/draw.js';
import { fitView } from '../src/view.js';
import { createChain } from '../src/chain.js';

function recorder() {
  const calls = [];
  return new Proxy({ calls }, {
    get: (t, key) => (key in t ? t[key] : (...args) => calls.push([key, ...args])),
    set: (t, key, value) => {
      t[key] = value;
      return true;
    },
  });
}

const view = fitView({ left: 0, right: 10, bottom: -5, top: 1 }, 900, 540, 0.1);

test('links big enough to see are drawn as alternating ovals and bars', () => {
  const ctx = recorder();
  const chain = createChain({ x: 0, y: 0 }, { x: 10, y: 0 }, 12, 20);
  assert.equal(drawChain(ctx, view, chain), 'links');
  const ovals = ctx.calls.filter((c) => c[0] === 'ellipse').length;
  assert.equal(ovals, 10);
});

test('links too small to see are drawn as one line', () => {
  const ctx = recorder();
  const chain = createChain({ x: 0, y: 0 }, { x: 10, y: 0 }, 12, 400);
  assert.equal(drawChain(ctx, view, chain), 'line');
  assert.equal(ctx.calls.filter((c) => c[0] === 'lineTo').length, 400);
});

test('each pull arrow points from its post down into the chain', () => {
  const P = { x: 0, y: 0 };
  const Q = { x: 10, y: 0 };
  for (const [side, post, slope, dir] of [['left', P, -1, 1], ['right', Q, 1, -1]]) {
    const ctx = recorder();
    const len = drawPull(ctx, view, post, slope, 1, 60, side);
    assert.equal(len, 60);
    const p = view.toPx(post.x, post.y);
    const tip = ctx.calls.find((c) => c[0] === 'lineTo');
    assert.ok(Math.sign(tip[1] - p.x) === dir, `${side} goes inwards`);
    assert.ok(tip[2] > p.y, `${side} goes down the screen`);
  }
});

test('arrow length follows the pull but stays readable', () => {
  assert.equal(drawPull(recorder(), view, { x: 0, y: 0 }, -1, 0.01, 60, 'left'), 14);
  assert.equal(drawPull(recorder(), view, { x: 0, y: 0 }, -1, 50, 60, 'left'), 160);
});
