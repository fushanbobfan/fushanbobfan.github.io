import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawKeys, pickKey, height, WIDE, TALL } from '../src/chart.js';
import { TUNINGS, NAMES } from '../src/tuning.js';
import { harshness } from '../src/keys.js';

test('each key is written over its own column, and pointing there finds it', () => {
  const words = [];
  const ctx = new Proxy({}, { get: (_, key) => (key === 'fillText' ? (s, x, y) => words.push({ s, x, y }) : () => {}), set: () => true });
  const { narrow } = TUNINGS.werckmeister;
  drawKeys(ctx, narrow, 0);
  assert.equal(words.length, 24);
  for (const { s, x, y } of words) {
    const k = pickKey(x);
    assert.ok(s === NAMES[k] || s === harshness(narrow, k).toFixed(1), `${s} over ${NAMES[k]}`);
    assert.ok(y > 10 && y < TALL - 10);
  }
  assert.equal(pickKey(2), null);
  assert.equal(pickKey(WIDE - 2), null);
});

test('columns grow with the error and stay under the top', () => {
  assert.ok(height(41) > height(20) && height(20) > height(0));
  assert.equal(height(100), height(1000));
});

test('a column is as tall as its key is harsh, and the chosen one is outlined', () => {
  const { narrow } = TUNINGS.werckmeister;
  const [bars, outlines] = [[], []];
  const into = { fillRect: bars, strokeRect: outlines };
  drawKeys(new Proxy({}, { get: (_, key) => (...args) => into[key]?.push(args), set: () => true }), narrow, 3);
  assert.equal(bars.length, 13);
  for (const [x, , w, h] of bars.slice(1)) assert.equal(h, height(harshness(narrow, pickKey(x + w / 2))));
  assert.equal(outlines.length, 1);
  assert.equal(pickKey(outlines[0][0] + 27), 3);
});
