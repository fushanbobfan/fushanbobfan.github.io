import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitView, sceneBox, niceLength } from '../src/view.js';

test('the view keeps one scale both ways and round-trips points', () => {
  const view = fitView({ left: 0, right: 10, bottom: -4, top: 1 }, 900, 540, 0.1);
  // Width limits: 720 px for 10 m.
  assert.equal(view.scale, 72);
  for (const [x, y] of [[0, 0], [10, -4], [3.3, 0.7]]) {
    const p = view.toPx(x, y);
    const back = view.toWorld(p.x, p.y);
    assert.ok(Math.abs(back.x - x) < 1e-9 && Math.abs(back.y - y) < 1e-9);
  }
  // Up in the world is up on the screen.
  assert.ok(view.toPx(0, 1).y < view.toPx(0, 0).y);
});

test('the box holds both posts and the lowest point, with room above', () => {
  const box = sceneBox({ x: 0, y: 0 }, { x: 10, y: 3 }, -5);
  assert.equal(box.left, 0);
  assert.equal(box.right, 10);
  assert.equal(box.bottom, -5);
  assert.ok(box.top > 3);
});

test('a short chain between close posts is not blown up to fill the canvas', () => {
  const box = sceneBox({ x: 0, y: 0 }, { x: 2, y: 0 }, -0.1, 6);
  assert.ok(box.right - box.left >= 6);
  assert.ok(box.top - box.bottom >= 3);
  assert.equal((box.left + box.right) / 2, 1);
});

test('scale bars use round lengths', () => {
  assert.equal(niceLength(0.9), 1);
  assert.equal(niceLength(1.8), 2);
  assert.equal(niceLength(4.2), 5);
  assert.equal(niceLength(8), 10);
  assert.ok(Math.abs(niceLength(0.031) - 0.02) < 1e-12);
});
