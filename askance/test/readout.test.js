import { test } from 'node:test';
import assert from 'node:assert/strict';
import { overRim, pathText, placeText, stretchText } from '../src/readout.js';
import { HIT, PLACE, RISE, eyeAt, smear, trace } from '../src/optics.js';

test('the place to stand', () => {
  assert.match(placeText(PLACE, 3.3), /right place.*upright/);
  assert.match(placeText({ ...PLACE, turn: 3 }, 3.3), /nearly right/);
  assert.match(placeText({ ...PLACE, turn: 40 }, 3.3), /turned and crowded towards its left side\.$/);
  assert.match(placeText({ ...PLACE, turn: -40 }, 3.3), /right side/);
  assert.match(placeText({ ...PLACE, high: 20 }, 3.3), /squashed/);
  assert.match(placeText({ ...PLACE, high: 70 }, 3.3), /stretched upwards\. Its top has run off/);
  assert.match(placeText({ ...PLACE, high: 46 }, 1.5), /stretched upwards\.$/);
});

test('the rim cuts the picture off just when no line of sight finds its top', () => {
  for (const radius of [1.5, 2.6, 3.3]) {
    const { x, y } = smear(0.5, RISE, radius);
    for (const far of [25, 40, 70]) {
      for (let high = 20; high <= 70; high += 5) {
        // Look for the top of the picture along the front of the mirror.
        let least = Infinity;
        for (let z = 0.01; z < 12; z += 0.01) {
          const eye = eyeAt({ turn: 0, far, high });
          const met = trace(eye, [0, -radius - eye[1], z - high], radius);
          if (met.hit === HIT.MIRROR) least = Math.min(least, Math.hypot(met.x - x, met.y - y));
        }
        if (Math.abs(least - 0.05) < 0.04) continue;
        assert.equal(overRim({ far, high }, radius), least > 0.05, `${radius} ${far} ${high} ${least}`);
      }
    }
  }
});

test('how far the edges are stretched', () => {
  assert.equal(stretchText(3.3), 'The top edge of the picture is 4.6 cm long in the mirror and 37.1 cm long on the paper. The bottom edge is 14.8 cm there.');
});

test('the way of one spot', () => {
  assert.match(pathText([0.5, 0.5], 3), /at the middle/);
  assert.match(pathText([0.1, 0.5], 3), /to the left/);
  assert.match(pathText([0.9, 0.5], 3), /to the right/);
});
