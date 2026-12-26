import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrapText, sheetText } from '../src/readout.js';
import { fresh, snipAlong, replay } from '../src/paper.js';
import { DESIGNS, snip } from '../src/snips.js';

const after = (spot, arms = 6) => snipAlong(fresh(arms), snip({ spot, shape: 'point', at: 0.5, size: 60 }, arms));

test('the scrap sentence follows the folds the scrap touches', () => {
  assert.match(scrapText(fresh(6)), /twelve layers thick/);
  assert.match(scrapText(after('A')), /one fold.*six scraps/);
  assert.match(scrapText(after('B', 8)), /one fold.*eight scraps/);
  assert.match(scrapText(after('rim')), /no fold.*twelve scraps/);
  assert.match(scrapText(after('rim', 8)), /no fold.*16 scraps/);
  assert.match(scrapText(after('tip')), /both folds.*single piece/);
});

test('a line that frees several bits counts every scrap', () => {
  const both = snipAlong(fresh(6), [[400, -5], [450, 60], [500, -5], [550, 60], [600, -5]].map(([x, y]) => ({ x, y })));
  assert.match(scrapText(both), /two bits of the packet, 12 separate scraps/);
});

test('a miss and a slit are told apart', () => {
  assert.match(scrapText(snipAlong(fresh(6), [{ x: 300, y: -90 }, { x: 600, y: -90 }])), /cut nothing off/);
  assert.match(scrapText(snipAlong(fresh(6), [{ x: 500, y: -5 }, { x: 500, y: 140 }])), /stopped inside/);
});

test('the sheet sentence counts holes, or says why it fell apart', () => {
  assert.equal(sheetText(fresh(6)), 'The sheet opens in one piece, with no holes.');
  assert.equal(sheetText(after('A')), 'The sheet opens in one piece, with six holes.');
  assert.equal(sheetText(after('tip')), 'The sheet opens in one piece, with one hole.');
  assert.match(sheetText(replay(6, DESIGNS.apart.cuts.map((c) => c(6)))), /falls into six pieces\. One fold/);
});
