import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRAFTS, DEG, boatSpeed, noGoEdge, polar } from '../src/sail.js';
import { forceText, pointOfSail, polarText, speedText, story } from '../src/story.js';

test('speeds come in m/s and knots, forces in N or kN', () => {
  assert.equal(speedText(5), '5 m/s (9.7 knots)');
  assert.equal(speedText(10.29), '10.3 m/s (20 knots)');
  assert.equal(forceText(4.24), '4.2 N');
  assert.equal(forceText(560.4), '560 N');
  assert.equal(forceText(1450), '1.5 kN');
});

test('points of sail follow the heading, with the no-go zone first', () => {
  assert.equal(pointOfSail(25, 30), 'in the no-go zone');
  assert.equal(pointOfSail(45, 30), 'close-hauled');
  assert.equal(pointOfSail(70, 30), 'on a close reach');
  assert.equal(pointOfSail(90, 30), 'on a beam reach');
  assert.equal(pointOfSail(130, 30), 'on a broad reach');
  assert.equal(pointOfSail(175, 30), 'running before the wind');
});

test('a stalled boat is told how far to bear away; an iceboat blames its runners', () => {
  const p = polar(5, CRAFTS.dinghy, 2);
  const text = story(CRAFTS.dinghy, 5, 10, boatSpeed(10 * DEG, 5, CRAFTS.dinghy), noGoEdge(p));
  assert.match(text, /no-go zone/);
  assert.match(text, new RegExp(`at least ${noGoEdge(p)}° off the wind`));
  assert.match(text, /drag of the water/);
  const ice = story(CRAFTS.iceboat, 5, 10, boatSpeed(10 * DEG, 5, CRAFTS.iceboat), 22);
  assert.match(ice, /friction of its runners/);
});

test('a moving boat\'s story gives its speed, the wind on board and the forces', () => {
  const s = boatSpeed(90 * DEG, 5, CRAFTS.dinghy);
  const text = story(CRAFTS.dinghy, 5, 90, s, 28);
  assert.match(text, /beam reach/);
  assert.match(text, new RegExp(speedText(s.speed).replace(/[()]/g, '\\$&')));
  assert.match(text, /% of the speed of the wind/);
  assert.match(text, /further forward than the true wind/);
  assert.match(text, /keel resists/);
  const run = story(CRAFTS.dinghy, 5, 180, boatSpeed(Math.PI, 5, CRAFTS.dinghy), 28);
  assert.match(run, /weaker than the true wind/);
  assert.match(run, /same direction as the true wind/);
  assert.doesNotMatch(run, /sideways/);
  const ice = story(CRAFTS.iceboat, 5, 90, boatSpeed(90 * DEG, 5, CRAFTS.iceboat), 22);
  assert.match(ice, /times the speed of the wind/);
  assert.match(ice, /runners resist/);
});

test('the polar story names the no-go edge, the zigzag and when gybing pays', () => {
  const boat = polarText(CRAFTS.dinghy, 5, polar(5, CRAFTS.dinghy, 2));
  assert.match(boat, /cannot sail closer than \d+° to the wind/);
  assert.match(boat, /zigzags at about \d+°/);
  assert.match(boat, /running straight before the wind/);
  const ice = polarText(CRAFTS.iceboat, 5, polar(5, CRAFTS.iceboat, 2));
  assert.match(ice, /times the wind/);
  assert.match(ice, /gybing at \d+°/);
  assert.match(ice, /faster than the wind itself/);
});
