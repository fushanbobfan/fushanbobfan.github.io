import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallText, loadText, pileText, reachText, searchText, seamText, topText } from '../src/readout.js';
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

test('a free pile is set against a single file', () => {
  assert.equal(pileText(3, 1, true), '3 bricks reach 1.00 brick length past the edge. In single file they could only reach 0.92.');
  assert.match(pileText(3, 0.5, true), /they could reach 0\.92/);
  assert.equal(pileText(1, 0.4, true), 'One brick reaches 0.40 brick lengths past the edge.');
  assert.match(pileText(0, 0, true), /Put a brick/);
  assert.match(pileText(3, 1, false), /Let go and it falls/);
});

test('the load on a brick adds up the pushes from above', () => {
  const pushes = [{ under: 0, size: 0.4 }, { under: 0, size: 0.6 }, { under: 1, size: 0.5 }];
  assert.match(loadText(0, 0, pushes), /in row 1, carries the weight of 1\.00 brick\./);
  assert.match(loadText(1, 1, pushes), /in row 2, carries the weight of 0\.50 bricks/);
  assert.match(loadText(2, 1, pushes), /carries nothing/);
});

test('the search is measured against the best known', () => {
  const best = [{ x: 0, row: 0 }, { x: -0.5, row: 1 }, { x: 0.5, row: 1 }];
  assert.match(searchText({ tries: 1234, best }), /^1,234 piles tried\. .* 1\.000\. That is the best known for 3 bricks/);
  assert.match(searchText({ tries: 5, best: best.slice(0, 2) }), /reaches 0\.500\. The best known for 2 bricks is 0\.750/);
  // Six bricks a hair short read the same to three places.
  const six = Array.from({ length: 6 }, (_, row) => ({ x: 1.4366 - 0.5, row }));
  assert.match(searchText({ tries: 5, best: six }), /1\.437\. That is the best known/);
});
