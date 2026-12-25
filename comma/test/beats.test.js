import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INTERVALS, pair, swell, overtones, inTuning, OVERTONES } from '../src/beats.js';
import { TUNINGS, NAMES, MIDDLE_C, pitch, frequency } from '../src/tuning.js';

const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test('a pure interval does not beat, and an equal-tempered one beats at the textbook rate', () => {
  for (const key of Object.keys(INTERVALS)) near(pair(key, MIDDLE_C, 0).rate, 0);
  const equal = TUNINGS.equal.narrow;
  const rate = (interval) => pair(interval, MIDDLE_C, inTuning(equal, 0, interval).off).rate;
  near(rate('fifth'), Math.abs(3 * MIDDLE_C - 2 * MIDDLE_C * 2 ** (7 / 12)));
  near(rate('major'), 5 * MIDDLE_C * (4 * 2 ** (4 / 12) / 5 - 1));
  near(rate('minor'), 6 * MIDDLE_C * (1 - 5 * 2 ** (3 / 12) / 6));
  near(rate('fifth'), 0.886, 0.001);
  near(rate('major'), 10.382, 0.001);
});

test('an octave up, the same interval beats twice as fast', () => {
  near(pair('major', 2 * MIDDLE_C, 10).rate, 2 * pair('major', MIDDLE_C, 10).rate);
});

test('the swell is the loudness of the two sines added together', () => {
  // Add the shared overtones of a fifth directly and take the peak in each short window.
  const { meet, rate } = pair('fifth', 200, 12);
  for (const beats of [0, 0.2, 0.5, 0.8, 1]) {
    const t0 = beats / rate;
    let peak = 0;
    for (let t = t0; t < t0 + 1.2 / 600; t += 1e-6) {
      peak = Math.max(peak, Math.abs(Math.sin(2 * Math.PI * meet[0] * t) / 3 + Math.sin(2 * Math.PI * meet[1] * t) / 2));
    }
    near(peak / (1 / 2 + 1 / 3), swell('fifth', beats), 0.02);
  }
  assert.equal(swell('fifth', 0), 1);
  near(swell('fifth', 0.5), 0.2);
});

test('an interval in a tuning has the pitches of that tuning', () => {
  for (const { narrow } of Object.values(TUNINGS)) {
    for (let k = 0; k < 12; k++) {
      for (const interval of Object.keys(INTERVALS)) {
        const { lower, off, names } = inTuning(narrow, k, interval);
        const { upper } = pair(interval, lower, off);
        const target = pitch(narrow, NAMES.indexOf(names[1]));
        const above = 1200 * Math.log2(upper / MIDDLE_C);
        near(((above - target + 600) % 1200 + 1200) % 1200, 600, 1e-6);
        near(lower, frequency(pitch(narrow, k)));
      }
    }
  }
  assert.deepEqual(inTuning(TUNINGS.equal.narrow, 0, 'minor').names, ['C', 'E♭']);
  near(inTuning(TUNINGS.equal.narrow, 0, 'fifth', -1).lower, MIDDLE_C / 2);
});

test('shared overtones come in pairs that coincide when pure', () => {
  for (const key of Object.keys(INTERVALS)) {
    const { lower, upper } = overtones(key, 100, 0);
    assert.equal(lower.length, OVERTONES);
    const [a, b] = [lower, upper].map((list) => list.filter((o) => o.shared));
    assert.ok(a.length >= 1);
    assert.equal(a.length, b.length);
    a.forEach((o, i) => near(o.f, b[i].f));
  }
});
