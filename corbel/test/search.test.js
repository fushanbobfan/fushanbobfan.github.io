import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attempt, bestKnown, searchFrom, slideOut, spent } from '../src/search.js';
import { PILES, furthest, sound } from '../src/pile.js';
import { carry } from '../src/balance.js';
import { bestReach } from '../src/stack.js';

const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const column = (count) => Array.from({ length: count }, (_, row) => ({ x: -2, row }));

test('a pile slides out until its centre of mass is over the edge', () => {
  assert.ok(Math.abs(furthest(slideOut(column(4))) - 0.5) < 1e-5);
  assert.ok(Math.abs(furthest(slideOut(PILES.two.bricks.map(({ x, row }) => ({ x: x - 1, row })))) - 1) < 1e-5);
  assert.equal(slideOut(column(4), 0.6), null);
  assert.equal(slideOut(PILES.triangle.bricks), null);
});

test('a pile on two feet stops where its front foot gives way', () => {
  // The front brick stands alone, so it may not pass its own middle.
  const out = slideOut([{ x: -2.2, row: 0 }, { x: -1, row: 0 }]);
  assert.ok(Math.abs(furthest(out) - 0.5) < 1e-5);
});

test('whatever the search keeps stands, and the best only gets better', () => {
  const search = searchFrom(column(6), dice(3));
  let last = furthest(search.best);
  for (let i = 0; i < 3000; i += 1) {
    const better = attempt(search);
    const reach = furthest(search.best);
    assert.ok(better ? reach > last : reach === last);
    last = reach;
    if (!better) continue;
    assert.ok(sound(search.best) && carry(search.best).stands);
    assert.equal(search.best.length, 6);
  }
  assert.ok(last > bestReach(6));
});

test('it finds the best four bricks from a plain column, and stops', () => {
  const search = searchFrom(column(4), dice(5));
  while (!spent(search)) attempt(search);
  assert.ok(Math.abs(furthest(search.best) - (15 - 4 * Math.SQRT2) / 8) < 2e-4);
});

test('it finds the best three, which only bricks laid end to end can reach', () => {
  const search = searchFrom(column(3), dice(9));
  while (!spent(search)) attempt(search);
  assert.ok(Math.abs(furthest(search.best) - 1) < 2e-4);
});

test('the best known never falls behind a single file', () => {
  for (let count = 1; count <= 16; count += 1) assert.ok(bestKnown(count) >= bestReach(count) - 1e-9);
});
