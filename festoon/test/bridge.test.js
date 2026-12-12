import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cable, catenaryThrough, parabolaThrough, gapTo } from '../src/bridge.js';
import { catenary } from '../src/catenary.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('the cable reaches both towers and dips to the chosen sag', () => {
  for (const q of [0, 0.3, 0.8, 1]) {
    const c = cable(100, 12, q);
    close(c.y(0), -12, 1e-9, `q=${q} lowest point`);
    close(c.y(50), 0, 1e-6, `q=${q} right tower`);
    close(c.y(-50), 0, 1e-6, `q=${q} left tower`);
  }
});

test('a bare chain is the catenary, and its length matches the catenary of that length', () => {
  const c = cable(100, 12, 0);
  const f = catenaryThrough(100, 12);
  assert.ok(gapTo(c, f) < 1e-6, `gap ${gapTo(c, f)}`);
  // The same curve from the catenary module, given the length.
  const cat = catenary({ x: -50, y: 0 }, { x: 50, y: 0 }, c.length);
  close(cat.lowest.y, -12, 1e-6, 'catenary of the same length sags as far');
  // Horizontal pull a w_c, here as a share of the whole weight w_c L.
  close(c.H, cat.a / c.length, 1e-6, 'horizontal pull');
});

test('a weightless cable under a deck is the parabola, with H = W span / (8 sag)', () => {
  const c = cable(100, 12, 1);
  assert.ok(gapTo(c, parabolaThrough(100, 12)) < 1e-9);
  // Whole weight 1 spread over the span: H = (1 / span) span^2 / (8 sag).
  close(c.H, 100 / (8 * 12), 1e-9, 'horizontal pull');
});

test('the towers together hold up the whole weight', () => {
  for (const q of [0, 0.5, 0.95, 1]) {
    const c = cable(80, 20, q);
    close(c.lift, 1, 1e-6, `q=${q}`);
    close(c.wc * c.length + c.wd * c.span, 1, 1e-9, `q=${q} weights add up`);
  }
});

test('as the deck takes more of the weight the cable moves from catenary to parabola', () => {
  const cat = catenaryThrough(100, 40);
  const par = parabolaThrough(100, 40);
  let last = -1;
  for (const q of [0, 0.25, 0.5, 0.75, 1]) {
    const c = cable(100, 40, q);
    const toCat = gapTo(c, cat);
    const toPar = gapTo(c, par);
    assert.ok(toCat >= last - 1e-9, `q=${q}: farther from the catenary`);
    last = toCat;
    if (q === 0) assert.ok(toPar > 1, `bare chain is clearly not a parabola: ${toPar}`);
    if (q === 1) assert.ok(toPar < 1e-6);
  }
  // Through the same towers and lowest point, the catenary's flatter bottom
  // and steeper sides put it below the parabola at the quarter points.
  assert.ok(cat(25) < par(25));
});

test('loads outside 0..1 are refused', () => {
  assert.throws(() => cable(100, 10, -0.1));
  assert.throws(() => cable(100, 10, 1.2));
});
