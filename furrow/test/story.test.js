import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KELVIN_DEG, constructionText, metres, speedOf, speedText, story } from '../src/story.js';
import { G } from '../src/wave.js';

test('the speed comes from the length and the Froude number', () => {
  assert.ok(Math.abs(speedOf({ length: 10, froude: 1 }) - Math.sqrt(G * 10)) < 1e-12);
});

test('lengths read in centimetres below a metre', () => {
  assert.equal(metres(0.3), '30 cm');
  assert.equal(metres(2.345), '2.3 m');
  assert.equal(metres(31.4), '31 m');
});

test('speeds are given in m/s, km/h and knots', () => {
  assert.equal(speedText(10), '10 m/s (36 km/h, 19 knots)');
  assert.equal(speedText(0.9), '0.9 m/s (3.2 km/h, 1.7 knots)');
});

test('a moderate boat is brightest along the edge of the wedge', () => {
  const text = story({ length: 10, froude: 0.7 }, 18);
  assert.match(text, /A 10 m hull at 6\.9 m\/s/);
  assert.match(text, /Froude number of 0\.70/);
  assert.match(text, /31 m from crest to crest, 3\.1 hull lengths/);
  assert.match(text, /19\.5° on each side/);
  assert.match(text, /tallest along that edge, 18° out\./);
});

test('a fast boat looks narrower than the wedge', () => {
  const text = story({ length: 6, froude: 2.2 }, 7.5);
  assert.match(text, /tallest waves now lie only 7\.5° out/);
  assert.doesNotMatch(text, /along that edge/);
});

test('the Kelvin angle in degrees', () => {
  assert.ok(Math.abs(KELVIN_DEG - 19.4712) < 1e-4);
});

test('the followed wave is described, and flagged only right at the edge', () => {
  assert.match(constructionText(0, 0), /boat's own speed/);
  const edge = constructionText(35, 19.47);
  assert.match(edge, /0\.82 of the boat's speed/);
  assert.match(edge, /on the edge of the wedge/);
  const inside = constructionText(60, 15.2);
  assert.match(inside, /0\.5 of the boat's speed/);
  assert.match(inside, /15\.2° off the track\.$/);
  assert.doesNotMatch(constructionText(40, 19.3), /edge/);
});
