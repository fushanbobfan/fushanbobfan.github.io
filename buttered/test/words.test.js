// Every number that the page states in its text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { butterDown, landing, tip } from '../src/fall.js';

const lands = (height, slice) => landing(tip({ size: 0.1, out: 0.005, rub: 0.25, ...slice }), height).turn;
const at = (height, slice, want) => assert.equal(Math.round((lands(height, slice) * 180) / Math.PI), want);

test('the slice let go from the table, and the three ways to save it', () => {
  at(0.75, {}, 233);
  at(0.75, { speed: 1.5 }, 53);
  at(0.75, { size: 0.04, out: 0.002 }, 358);
  at(3, {}, 441);
});

test('a gentle push does not help', () => {
  for (const speed of [0.1, 0.2, 0.3, 0.4, 0.5]) assert.ok(butterDown(lands(0.75, { speed })), `${speed}`);
});

test('below some 11 cm it stays butter side up', () => {
  assert.ok(!butterDown(lands(0.105, {})));
  assert.ok(butterDown(lands(0.115, {})));
});
