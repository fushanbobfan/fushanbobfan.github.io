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
  const dp = polar(5, CRAFTS.dinghy, 2);
  const boat = polarText(CRAFTS.dinghy, 5, dp, noGoEdge(dp, 5, CRAFTS.dinghy));
  assert.match(boat, /cannot sail closer than \d+° to the wind/);
  assert.match(boat, /zigzags at about \d+°/);
  assert.match(boat, /running straight before the wind/);
  const ip = polar(5, CRAFTS.iceboat, 2);
  const ice = polarText(CRAFTS.iceboat, 5, ip, noGoEdge(ip, 5, CRAFTS.iceboat));
  assert.match(ice, /times the wind/);
  assert.match(ice, /gybing at \d+°/);
  assert.match(ice, /faster than the wind itself/);
});

test('an iceboat in a breath of wind is told it cannot move at all', () => {
  const p = polar(1, CRAFTS.iceboat, 10);
  assert.equal(noGoEdge(p, 1, CRAFTS.iceboat), null);
  const text = story(CRAFTS.iceboat, 1, 90, boatSpeed(90 * DEG, 1, CRAFTS.iceboat), null);
  assert.match(text, /cannot move on any heading/);
  assert.match(text, /friction of its runners/);
  assert.match(polarText(CRAFTS.iceboat, 1, p, null), /stands still on every heading/);
});

test('a boat that moves is never said to be in the no-go zone', () => {
  const s = boatSpeed(40 * DEG, 5, CRAFTS.dinghy);
  assert.ok(s.speed > 0);
  assert.doesNotMatch(story(CRAFTS.dinghy, 5, 40, s, 45), /no-go/);
});

test('an iceboat that can only be blown downwind is told it makes no progress upwind', () => {
  const p = polar(1.5, CRAFTS.iceboat, 2);
  const edge = noGoEdge(p, 1.5, CRAFTS.iceboat);
  assert.ok(edge > 90, `edge ${edge}`);
  const text = polarText(CRAFTS.iceboat, 1.5, p, edge);
  assert.match(text, /cannot make any progress upwind/);
  assert.doesNotMatch(text, /null/);
});

test('the race story times the best boat and says why the others lose', async () => {
  const { raceText } = await import('../src/story.js');
  const { race, fleet } = await import('../src/race.js');
  const { clock } = await import('../src/race-draw.js');
  const boats = fleet(46, 26).map((b) => ({ ...b, race: race(b.deg, 5, CRAFTS.dinghy, 1000) }));
  const text = raceText(boats, true, clock);
  assert.match(text, /best angle, 46° off the wind/);
  assert.match(text, /Pinching at 36°, it is slower through the water but takes a shorter course, and arrives .* later/);
  assert.match(text, /Sailing free at 61°, it is faster through the water but zigzags further out, and arrives .* later/);
  assert.match(raceText([], true, clock), /cannot make any progress upwind/);
  const down = fleet(180, 26, false).map((b) => ({ ...b, race: race(b.deg, 5, CRAFTS.dinghy, 1000, false) }));
  const dt = raceText(down, false, clock);
  assert.doesNotMatch(dt, /Running deeper/, 'a boat on the same heading as the best is not compared');
  assert.match(dt, /Reaching wider at 160°/);
});

test('while the no-go edge is being worked out the story leaves out its angle', () => {
  const stuck = story(CRAFTS.dinghy, 5, 10, boatSpeed(10 * DEG, 5, CRAFTS.dinghy), undefined);
  assert.match(stuck, /It has to bear away from the wind\./);
  assert.doesNotMatch(stuck, /undefined/);
  // A moving boat is never told it cannot move, whatever edge it is handed.
  const moving = boatSpeed(60 * DEG, 1, CRAFTS.dinghy);
  assert.ok(moving.speed > 0);
  assert.doesNotMatch(story(CRAFTS.dinghy, 1, 60, moving, null), /cannot move/);
});
