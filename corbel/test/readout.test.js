import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallText, reachText, seamText, topText } from '../src/readout.js';
import { bestLean, bestReach, middles } from '../src/stack.js';

test('the reach is told against the best there is', () => {
  assert.match(reachText(5, 0), /nothing past the edge/);
  assert.match(reachText(5, 0.5), /^5 bricks reach 0\.50 brick lengths past the edge\. The best with one to a row is 1\.14\.$/);
  assert.match(reachText(5, bestReach(5)), /No stack of 5 with one brick to a row gets further/);
  assert.match(reachText(1, 0.5), /^One brick reaches/);
  assert.doesNotMatch(reachText(1, 0.496), /No stack/);
  assert.match(reachText(6, 1), /1\.00 brick length past/);
});

test('each seam says who balances on what', () => {
  assert.match(seamText(0, 3, 0.25), /^The top brick balances on the brick below, 25\.0%/);
  assert.match(seamText(2, 3, 0), /^The top 3 bricks balance exactly over the edge of the table/);
  assert.match(fallText(1, 3), /^The weight of the top 2 bricks was past the edge of the brick below, so they tipped over/);
  assert.match(fallText(2, 3, true), /^At every seam/);
  assert.match(fallText(0, 1, true), /^The weight of the top brick was past the edge of the table, so it/);
});

test('four bricks are the first to carry one clear of the table', () => {
  assert.equal(topText(middles(bestLean(3))), '');
  assert.notEqual(topText(middles(bestLean(4))), '');
});
