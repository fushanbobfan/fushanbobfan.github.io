import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ladderX, ladderThickness, tickStep, spectralColour, spectrumX, SPECTRUM_PAD } from '../src/draw.js';

test('ladder positions and thicknesses invert each other and clamp', () => {
  for (const d of [0, 1, 207, 1499, 1500]) {
    assert.ok(Math.abs(ladderThickness(ladderX(d, 1048, 1500), 1048, 1500) - d) < 1e-9);
  }
  assert.equal(ladderThickness(-50, 1048, 1500), 0);
  assert.equal(ladderThickness(5000, 1048, 1500), 1500);
});

test('tick steps leave room for labels', () => {
  const s = tickStep(1500, 1016);
  assert.ok((s / 1500) * 1016 >= 60);
  assert.equal(s, 100);
  assert.equal(tickStep(1500, 300), 500);
});

test('spectral colours run from blue through green to red', () => {
  const [r1, , b1] = spectralColour(450);
  const [r2, g2, b2] = spectralColour(530);
  const [r3, g3, b3] = spectralColour(650);
  assert.ok(b1 > r1);
  assert.ok(g2 > 200 && g2 > r2 + 60 && g2 > b2 + 60);
  assert.ok(r3 > g3 && r3 > b3);
  assert.deepEqual(spectralColour(780).map((c) => c < 60), [true, true, true]);
});

test('the spectrum axis spans the plot', () => {
  assert.equal(spectrumX(380, 680), SPECTRUM_PAD.left);
  assert.equal(spectrumX(780, 680), 680 - SPECTRUM_PAD.right);
});
