import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLength, formatPercent, formatEclipse, heightFromSlider, sliderFromHeight, regime, sunShape, story, canopyStory, MAX_HEIGHT,
} from '../src/readout.js';
import { gapExtent, heightForRatio } from '../src/optics.js';
import { makeMask, GRID } from '../src/shapes.js';

test('lengths read in millimetres, centimetres or metres', () => {
  assert.equal(formatLength(0), '0 mm');
  assert.equal(formatLength(0.0021), '2 mm');
  assert.equal(formatLength(0.0002), '1 mm');
  assert.equal(formatLength(0.036), '3.6 cm');
  assert.equal(formatLength(0.41), '41 cm');
  assert.equal(formatLength(7.96), '8.0 m');
  assert.equal(formatLength(15.2), '15 m');
});

test('shares of sunlight keep two figures when small', () => {
  assert.equal(formatPercent(1), '100%');
  assert.equal(formatPercent(0.996), '100%');
  assert.equal(formatPercent(0.23), '23%');
  assert.equal(formatPercent(0.037), '3.7%');
  assert.equal(formatPercent(0.0027), '0.27%');
  assert.equal(formatEclipse(0), 'none');
  assert.equal(formatEclipse(0.6), "60% of the Sun's width covered");
});

test('the height slider runs from 2 cm to 20 m and finds its way back', () => {
  assert.equal(heightFromSlider(0), 0.02);
  assert.ok(Math.abs(heightFromSlider(120) - MAX_HEIGHT) < 1e-9);
  for (const h of [0.2, 1, 4, 8, 16]) {
    const v = sliderFromHeight(h);
    assert.ok(Math.abs(heightFromSlider(v) / h - 1) < 0.03, `${h}`);
  }
});

test('regimes and shapes', () => {
  assert.equal(regime(0.1), 'gap');
  assert.equal(regime(0.5), 'soft');
  assert.equal(regime(2), 'between');
  assert.equal(regime(6), 'sun');
  assert.equal(sunShape(90, 0), 'round');
  assert.equal(sunShape(30, 0), 'an oval');
  assert.equal(sunShape(90, 0.4), 'a crescent');
});

const gap = gapExtent(makeMask('triangle'), GRID, 0.04);

test('the story names the regime and says how high the gap must go', () => {
  const low = story({ gap, height: 0.2, elevation: 90, eclipse: 0, stats: { peak: 1 } });
  assert.match(low, /^A gap 3\.6 cm by 3\.2 cm, 20 cm above the ground\./);
  assert.match(low, /sharp copy of the gap/);
  assert.match(low, /Raise the gap to about 15 m and the spot turns round\.$/);

  const soft = story({ gap, height: 1, elevation: 90, eclipse: 0, stats: { peak: 1 } });
  assert.match(soft, /soft edges, in full sunlight\./);

  const mid = story({ gap, height: 5, elevation: 90, eclipse: 0.5, stats: { peak: 0.4 } });
  assert.match(mid, /half gap, half Sun/);
  assert.match(mid, /becomes a crescent\.$/);

  const high = story({ gap, height: 18, elevation: 30, eclipse: 0, stats: { peak: 0.004 } });
  assert.match(high, /comes in at a slant/);
  assert.match(high, /a picture of the Sun: an oval, and dim, getting 0\.40% of open sunlight/);
  assert.doesNotMatch(high, /Raise/);
});

test('the story says when the gap would have to be higher than the page goes', () => {
  const wide = gapExtent(makeMask('slit'), GRID, 0.1);
  assert.ok(heightForRatio(4, 90, wide) > MAX_HEIGHT);
  assert.match(story({ gap: wide, height: 4, elevation: 90, eclipse: 0, stats: { peak: 0.5 } }),
    /turns round only with the gap about \d+ m up, higher than most trees\.$/);
});

test('a closed gap lets nothing through', () => {
  assert.match(story({ gap: { width: 0, length: 0, area: 0 }, height: 1, elevation: 90, eclipse: 0, stats: { peak: 0 } }),
    /no sunlight gets through/);
});

test('the story does not promise full sunlight that the spot does not get', () => {
  const slit = gapExtent(makeMask('slit'), GRID, 0.1);
  const slanted = story({ gap: slit, height: 0.2, elevation: 10, eclipse: 0, stats: { peak: 0.205 } });
  assert.match(slanted, /keeps the gap's length and is smeared across to the Sun's width, but even its brightest point gets only 21% of open sunlight\./);
  const eclipsed = story({ gap, height: 0.2, elevation: 90, eclipse: 0.95, stats: { peak: 0.0636 } });
  assert.match(eclipsed, /sharp copy of the gap, lit to 6\.4% of open sunlight: all that the uncovered part of the Sun gives\./);
  assert.doesNotMatch(eclipsed, /full sunlight/);
});

test('the canopy story follows the Sun\'s picture from smaller than the gaps to larger than all of them', () => {
  const base = { elevation: 90, eclipse: 0, spots: 40, peak: 1, mean: 0.013 };
  assert.match(canopyStory({ ...base, height: 0.2 }), /the gaps' own shapes\. The floor shows 40 patches lit to at least half its brightest point, which gets 100% of open sunlight; on average the floor gets 1\.3%, the same at any height\.$/);
  assert.match(canopyStory({ ...base, height: 1 }), /smaller than most gaps, so most spots keep their gap's shape with soft edges\./);
  assert.match(canopyStory({ ...base, height: 4 }), /small gaps already cast round pictures of the Sun, the bigger ones still show their corners/);
  // A low Sun at 8 cm: 4 mm across but 2.5 cm long.
  assert.match(canopyStory({ ...base, height: 0.0796, elevation: 10 }), /soft edges, though the slanting light smears them out towards the Sun\./);
  assert.match(canopyStory({ ...base, height: 12, eclipse: 0.6 }), /most spots are pictures of the Sun, crescents/);
  assert.match(canopyStory({ ...base, height: 20, elevation: 40, spots: 1 }), /every spot is a picture of the Sun, all ovals, .*1 patch lit/);
});
