// The numbers that the page states in its text, read from the page itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { butterDown, landing, tip } from '../src/fall.js';

const text = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
const lands = (height, slice) => landing(tip({ size: 0.1, out: 0.005, rub: 0.25, ...slice }), height).turn;
const said = (before, height, slice) => assert.ok(text.includes(`${before} ${Math.round((lands(height, slice) * 180) / Math.PI)}°`), before);

test('the slice let go from the table, and the three ways to save it', () => {
  said('middle half a centimetre past the edge comes down at', 0.75);
  said('At one and a half metres a second it is over the edge before it has tipped much, and lands at', 0.75, { speed: 1.5 });
  said('A piece 4 cm long, with its middle 2 mm past the edge, spins fast enough to come round to', 0.75, { size: 0.04, out: 0.002 });
  said('From a metre and a half the whole slice gets round to', 1.5);
  assert.equal(text.match(/\d°/g).length, 4);
});

test('a gentle push does not help', () => {
  for (const speed of [0.1, 0.2, 0.3, 0.4, 0.5]) assert.ok(butterDown(lands(0.75, { speed })), `${speed}`);
});

test('lowering the table works only below some 11 cm', () => {
  assert.ok(text.includes('works only below some 11 cm'));
  assert.ok(!butterDown(lands(0.105)));
  assert.ok(butterDown(lands(0.115)));
});
