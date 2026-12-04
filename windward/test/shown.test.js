import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whatToShow } from '../src/shown.js';

const state = { speed: 2.4 };

test('a fresh polar gives its no-go edge, the boat\'s dot and a race', () => {
  const v = whatToShow({ fresh: true, noGo: 26, W: 5, points: [] }, state);
  assert.deepEqual(v, { fresh: true, noGo: 26, dotSpeed: 2.4, raceReady: true });
  const calm = whatToShow({ fresh: true, noGo: null, W: 1, points: [] }, { speed: 0 });
  assert.equal(calm.noGo, null, 'a craft that cannot move keeps its null edge');
});

test('a polar of another craft or wind lends nothing about the boat on screen', () => {
  const v = whatToShow({ fresh: false, noGo: null, W: 1, points: [] }, state);
  assert.deepEqual(v, { fresh: false, noGo: undefined, dotSpeed: null, raceReady: false });
});

test('before the first polar arrives there is nothing to lend', () => {
  assert.deepEqual(whatToShow(null, state), { fresh: false, noGo: undefined, dotSpeed: null, raceReady: false });
});
