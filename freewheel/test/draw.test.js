import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK } from '../src/bike.js';
import { eigenCurves, linear } from '../src/draw.js';

test('linear maps one interval onto another', () => {
  const f = linear(0, 10, 46, 806);
  assert.equal(f(0), 46);
  assert.equal(f(10), 806);
  assert.equal(f(5), 426);
});

test('eigenCurves samples four roots at evenly spaced speeds', () => {
  const curves = eigenCurves(BENCHMARK, 10, 40);
  assert.equal(curves.length, 41);
  assert.equal(curves.at(-1).v, 10);
  assert.ok(curves.every((c) => c.roots.length === 4));
});
