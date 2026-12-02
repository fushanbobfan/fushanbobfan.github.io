import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIELD, pitch } from '../src/flight.js';
import { lateShare } from '../src/late.js';
import { clockText, clockTime, lateText, lengthText, pushWords, speedText, story, zoneCall } from '../src/story.js';

test('readouts give both unit systems', () => {
  assert.equal(speedText(95), '95 mph (153 km/h)');
  assert.equal(lengthText(0.508), '51 cm (20 in)');
  assert.equal(lengthText(-0.254), '25 cm (10 in)');
  assert.equal(lengthText(0.01), '1 cm (0.4 in)');
});

test('clock positions read like a clock and name the push', () => {
  assert.equal(clockTime(12), '12:00');
  assert.equal(clockTime(0), '12:00');
  assert.equal(clockTime(1.5), '1:30');
  assert.equal(clockTime(9.25), '9:15');
  assert.equal(clockText(12), '12:00, straight up: backspin');
  assert.equal(clockText(6), '6:00, straight down: topspin');
  assert.equal(pushWords(3), "to the catcher's right");
  assert.equal(pushWords(1.5), "up and to the catcher's right");
  assert.equal(pushWords(7), "down and to the catcher's left");
  assert.equal(pushWords(10.5), "up and to the catcher's left");
});

test('the zone call counts a ball that clips the edge as a strike', () => {
  const r = 0.0366;
  assert.equal(zoneCall([0, 0, FIELD.target]), 'a strike');
  assert.equal(zoneCall([0, FIELD.plateWidth / 2 + r - 0.001, FIELD.target]), 'a strike');
  assert.equal(zoneCall([0, FIELD.plateWidth / 2 + r + 0.001, FIELD.target]), "a ball, wide to the catcher's right");
  assert.equal(zoneCall([0, -0.5, 1.5]), "a ball, high and wide to the catcher's left");
  assert.equal(zoneCall([0, 0, 0.2]), 'a ball, low');
  // Near a corner the ball must reach the corner itself, not just each edge's line.
  const w = FIELD.plateWidth / 2;
  const top = FIELD.zoneTop;
  assert.equal(zoneCall([0, w + 0.03, top + 0.03]), "a ball, high and wide to the catcher's right");
  assert.equal(zoneCall([0, w + 0.02, top + 0.02]), 'a strike');
});

test('a backspinning fastball is held up but does not rise', () => {
  const s = { mph: 95, rpm: 2300, clock: 12, efficiency: 0.9 };
  const text = story(s, pitch(s));
  assert.match(text, /^Thrown at 95 mph \(153 km\/h\), the ball reaches the plate in 0\.40 s at \d+ mph, a ball, high\./);
  assert.match(text, /crosses \d+ cm \(\d+ in\) higher than the same throw without spin/);
  assert.match(text, /It does not rise: it loses height all the way to the plate/);
  const floater = { mph: 50, rpm: 3500, clock: 12, efficiency: 1 };
  const slow = story(floater, pitch(floater));
  assert.doesNotMatch(slow, /does not rise/);
  assert.match(slow, /below the line it was thrown along|above the line it was thrown along/);
});

test('a curveball crosses lower, and a sideways spin names the side', () => {
  const curve = { mph: 79, rpm: 2500, clock: 6, efficiency: 0.7 };
  assert.match(story(curve, pitch(curve)), /crosses \d+ cm \(\d+ in\) lower/);
  const slider = { mph: 85, rpm: 2400, clock: 9, efficiency: 0.4 };
  assert.match(story(slider, pitch(slider)), /further to the catcher's left/);
});

test('no spin and pure gyro spin each say why the ball goes where it was aimed', () => {
  const none = { mph: 85, rpm: 0, clock: 12, efficiency: 1 };
  assert.match(story(none, pitch(none)), /a strike\. With no spin, only gravity and drag act on it/);
  const gyro = { mph: 85, rpm: 2400, clock: 12, efficiency: 0 };
  const text = story(gyro, pitch(gyro));
  assert.match(text, /\d cm \(1\.\d in\) further to the catcher's (left|right)/);
  assert.match(text, /starts as gyro spin about the flight path, which pushes nowhere/);
  const weak = { mph: 85, rpm: 20, clock: 12, efficiency: 1 };
  assert.match(story(weak, pitch(weak)), /spins at 20 rpm, but it is not enough to push the ball more than a centimetre/);
});

test('a ball that dives into the dirt says how far short it landed', () => {
  const s = { mph: 55, rpm: 3500, clock: 6, efficiency: 1 };
  assert.match(story(s, pitch(s)), /dives into the ground \d+\.\d m short of the plate/);
});

test('the late-break line gives the share, the distance left and both gaps', () => {
  const s = { mph: 95, rpm: 2300, clock: 12, efficiency: 0.9 };
  const p = pitch(s);
  assert.equal(
    lateText(p, lateShare(p)),
    'In the last 0.15 s, about as long as a big-league swing takes, the ball covers its last 5.9 m and 60% of the gap opens. When the batter has to start the swing, the two balls are 18 cm (7.2 in) apart; at the plate, 46 cm (18 in).',
  );
  const none = pitch({ mph: 85, rpm: 0, clock: 12, efficiency: 1 });
  assert.equal(lateText(none, lateShare(none)), '');
  const dirt = pitch({ mph: 55, rpm: 3500, clock: 6, efficiency: 1 });
  assert.equal(lateText(dirt, lateShare(dirt)), '', 'nothing to swing at once the ball is in the dirt');
  // Mostly gyro spin, slowly thrown: the push fades as the path bends, and
  // the gap narrows a little at the end.
  const fading = pitch({ mph: 50, rpm: 2400, clock: 9, efficiency: 0.15 });
  const late = lateShare(fading);
  assert.ok(late.share < 0, String(late.share));
  const words = lateText(fading, late);
  assert.match(words, /the gap no longer grows: it opened earlier/);
  assert.doesNotMatch(words, /-\d+%/);
});
