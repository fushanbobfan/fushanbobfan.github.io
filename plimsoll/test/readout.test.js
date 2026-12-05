import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  metres, degrees, seconds, displacement, rightingMoment, moment, heelLabel, leverLabel, story, outcome, lowSide,
  ruleValue, limitSentence, offCentre, listLabel, gmReadLabel,
} from '../src/readout.js';

const DEG = Math.PI / 180;

test('numbers read with a true minus sign and no negative zero', () => {
  assert.equal(metres(0.432), '0.43 m');
  assert.equal(metres(-0.3222), '−0.32 m');
  assert.equal(metres(-0.001), '0.00 m');
  assert.equal(metres(3, 1), '3.0 m');
  assert.equal(degrees(25.72, 1), '25.7°');
  assert.equal(degrees(-0.2), '0°');
  assert.equal(seconds(7.46), '7.5 s');
  assert.match(seconds(null), /does not roll back/);
});

test('displacement and righting moment use sea water', () => {
  assert.equal(displacement(28), '28.7 t per metre');
  assert.ok(Math.abs(rightingMoment(30, 1) - 1.025 * 9.81 * 30) < 1e-9);
  assert.equal(moment(30, 0.5), '151 kN·m per metre');
  assert.equal(moment(30, 0.001), '0 kN·m per metre');
});

test('a positive heel puts the left side down', () => {
  assert.equal(lowSide(0.1), 'left');
  assert.equal(lowSide(-0.1), 'right');
  assert.equal(heelLabel(0.001), 'upright');
  assert.equal(heelLabel(Math.PI), 'upside down');
  assert.equal(heelLabel(-20 * DEG), 'heeled 20° to the right');
  assert.equal(leverLabel(0.01), '');
  assert.equal(leverLabel(0.43), 'righting lever GZ 0.43 m');
  assert.equal(leverLabel(-0.2), 'capsizing lever 0.20 m');
});

test('the sentence follows the sign of the righting lever on either side', () => {
  const left = story({ phi: 15 * DEG, gz: 0.3, gm: 1, area: 30 });
  assert.match(left, /moved to the left/);
  assert.match(left, /0\.30 m to the left of G/);
  assert.match(left, /back upright with 90 kN·m/);
  const right = story({ phi: -15 * DEG, gz: 0.3, gm: 1, area: 30 });
  assert.match(right, /moved to the right/);
  assert.match(right, /0\.30 m to the right of G/);
  const over = story({ phi: -15 * DEG, gz: -0.1, gm: -0.3, area: 30 });
  assert.match(over, /still 0\.10 m to the left of G, on the high side/);
  assert.match(over, /further over/);
  assert.match(story({ phi: 25.7 * DEG, gz: 0, gm: -0.3, area: 30 }), /balances here/);
});

test('upright, upside down and past 90 degrees have their own sentences', () => {
  assert.match(story({ phi: 0, gz: 0, gm: 1, area: 30 }), /straight below/);
  assert.match(story({ phi: 0, gz: 0, gm: 1, area: 30, bAbove: true }), /B is straight above the centre of gravity G/);
  assert.match(story({ phi: Math.PI, gz: 0, gm: 1, area: 30, bAbove: true }), /again straight above G/);
  assert.match(story({ phi: 0, gz: 0, gm: -0.32, area: 30 }), /GM is −0\.32 m/);
  assert.match(story({ phi: Math.PI, gz: 0, gm: 1, area: 30 }), /Upside down/);
  assert.match(story({ phi: 120 * DEG, gz: -0.5, gm: 1, area: 30 }), /towards upside down/);
  assert.match(story({ phi: 100 * DEG, gz: 0.2, gm: 1, area: 30 }), /still turns it back/);
});

test('the outcome names upright, upside down and the angle of loll', () => {
  const none = { loll: null };
  assert.match(outcome(0.001, none), /upright/);
  assert.match(outcome(-Math.PI, none), /upside down/);
  assert.match(outcome(-25.7 * DEG, { loll: 25.72 }), /leaning 26° to the right, its angle of loll/);
  assert.match(outcome(40 * DEG, { loll: 25.72 }), /heeled 40° to the left/);
});

test('rule values and the limit sentence', () => {
  assert.equal(ruleValue(0.0551, 'm·rad'), '0.055 m·rad');
  assert.equal(ruleValue(24.97, '°'), '25.0°');
  assert.equal(ruleValue(-0.32, 'm'), '−0.32 m');
  assert.match(limitSentence(null, 3, 6), /No height of G/);
  assert.match(limitSentence(4.35, 4.35, 6), /4\.35 m above the keel\. G is now 0\.00 m below it, so the ship passes/);
  assert.match(limitSentence(6, 7, 6), /6\.00 m, at the deck itself/);
});

test('G off the centreline: its offset, the list and the GM read from it', () => {
  assert.equal(offCentre(0.001), 'none, on the centreline');
  assert.equal(offCentre(-0.1), '0.10 m to the left');
  assert.equal(listLabel(0), 'none: G is on the centreline');
  assert.equal(listLabel(null), 'none short of upside down');
  assert.equal(listLabel(-4.96), '5.0° to the right');
  assert.equal(listLabel(-131.2), 'it goes over, to rest at 131° to the right');
  assert.equal(gmReadLabel(null, 1), 'needs a list of 10° or less');
  assert.equal(gmReadLabel(1.142, 1.147), '1.14 m (from the hull: 1.15 m)');
  assert.match(story({ phi: 0, gz: -0.1, gm: 1, area: 30, tcg: 0.1 }), /0\.10 m to the right of the centreline.*heel the ship to the right/);
  assert.match(outcome(-5 * DEG, { loll: 5 }, 0.1), /listing 5\.0° to the right, where B has moved out/);
  assert.match(outcome(-130 * DEG, { loll: null }, 1), /went over and came to rest heeled 130° to the right/);
  const flipped = story({ phi: Math.PI, gz: -1, gm: 1, area: 30, tcg: 1 });
  assert.doesNotMatch(flipped, /straight below/);
  assert.match(flipped, /1\.00 m to the/);
});
