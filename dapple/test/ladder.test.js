import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RATIOS, ladderHeights, ladder, rungAt, ratioLabel } from '../src/ladder.js';
import { gapExtent, measure, sunToGap } from '../src/optics.js';
import { makeMask, GRID } from '../src/shapes.js';

const mask = makeMask('triangle');
const gap = gapExtent(mask, GRID, 0.03);

test('each rung sits at the height that gives its ratio of Sun to gap', () => {
  const rungs = ladderHeights(gap, 60);
  assert.equal(rungs.length, RATIOS.length);
  for (const { ratio, height } of rungs) assert.ok(Math.abs(sunToGap(height, 60, gap) - ratio) < 1e-9);
  for (let k = 1; k < rungs.length; k++) assert.ok(rungs[k].height > rungs[k - 1].height);
});

test('down the ladder the spot goes from the gap in full sunlight to a dim picture of the Sun', () => {
  const rungs = ladder({ mask, n: GRID, gapWidth: 0.03, gap, elevation: 90, m: 64 });
  const stats = rungs.map((r) => measure(r.result));
  assert.ok(stats[0].peak > 0.99, `${stats[0].peak}`);
  for (let k = 1; k < stats.length; k++) assert.ok(stats[k].peak <= stats[k - 1].peak + 1e-9);
  const last = rungs.at(-1);
  const d = 2 * last.result.image.across;
  assert.ok(Math.abs(stats.at(-1).width - d) < 0.15 * d);
});

test('points on the strip map to rungs', () => {
  assert.equal(rungAt(0, 600), 0);
  assert.equal(rungAt(599, 600), 5);
  assert.equal(rungAt(250, 600), 2);
  assert.equal(rungAt(-1, 600), -1);
  assert.equal(rungAt(600, 600), -1);
});

test('rung labels say the size of the Sun\'s picture against the gap', () => {
  assert.equal(ratioLabel(0.125), 'Sun 1/8 of the gap');
  assert.equal(ratioLabel(0.5), 'Sun 1/2 of the gap');
  assert.equal(ratioLabel(1), 'Sun as wide as the gap');
  assert.equal(ratioLabel(4), 'Sun 4× the gap');
});
