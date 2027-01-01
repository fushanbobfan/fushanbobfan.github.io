import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeText, landingText, savedText, spare } from '../src/readout.js';

const turned = (angle) => ({ turn: (angle * Math.PI) / 180, time: 0.5 });

test('the side is right all the way round', () => {
  for (const [angle, side] of [[0, 'up'], [80, 'up'], [100, 'down'], [180, 'down'], [260, 'down'], [280, 'up'], [360, 'up'], [460, 'down']]) {
    assert.match(landingText(turned(angle)), new RegExp(`^Butter side ${side}\\. It has turned ${angle}°`));
  }
});

test('a landing near the edge is called close', () => {
  for (const [angle, left] of [[0, 90], [85, 5], [95, 5], [180, 90], [262, 8], [290, 20]]) {
    assert.ok(Math.abs(spare(turned(angle).turn) - left) < 1e-9);
    assert.equal(/either way/.test(landingText(turned(angle))), left < 10);
  }
});

test('the start at the edge is told both ways', () => {
  const end = { time: 0.179, turn: 0.89, spin: 2 * Math.PI };
  assert.match(edgeText({ end, slipped: Math.PI / 12 }), /^It tips by 15° before .* after 0\.18 s at 51°.* 1\.0 turns a second/);
  assert.match(edgeText({ end, slipped: null }), /^It slides from the start/);
});

test('a slice that leans on the table is told apart', () => {
  const spot = { ...turned(16), leaning: true };
  assert.match(landingText(spot), /^Butter side up\. It has tipped by only 16° .* still leans on the table/);
  assert.match(edgeText({ end: {}, slipped: null }, spot), /too low/);
});

test('the stretches are told in words', () => {
  assert.equal(savedText('speed', [[0.9, 2]], [0, 2], 0.75), 'From 75 cm the butter stays up with a push of at least 90 cm/s.');
  assert.equal(savedText('out', [[0.001, 0.004], [0.01, 0.02]], [0.001, 0.04], 1), 'From 100 cm the butter stays up with its middle at most 0.40 cm past the edge, or with its middle 1.00 to 2.00 cm past the edge.');
  assert.equal(savedText('size', [[0.02, 0.2]], [0.02, 0.2], 0.1), 'From 10 cm the butter stays up anywhere along this line.');
  assert.match(savedText('out', [[0.00943, 0.02638]], [0.001, 0.04], 0.75), /0\.95 to 2\.63 cm/);
  assert.match(savedText('speed', [[0.5012, 0.5088]], [0, 2], 0.75), /on its butter/);
  assert.match(savedText('size', [], [0.02, 0.2], 1), /on its butter all along this line/);
});
