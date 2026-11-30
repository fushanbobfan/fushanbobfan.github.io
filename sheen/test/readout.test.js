import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nm, degrees, percent, hex, hueName, story } from '../src/readout.js';
import { fringeWavelengths, SOAP_FILM } from '../src/optics.js';

test('formats', () => {
  assert.equal(nm(206.6), '207 nm');
  assert.equal(degrees(Math.PI / 4), '45°');
  assert.equal(percent(0.0771), '7.7%');
  assert.equal(hex([98, 0, 166]), '#6200a6');
});

test('hue names follow the spectrum', () => {
  assert.deepEqual([420, 470, 500, 540, 580, 610, 680].map(hueName), [
    'violet', 'blue', 'cyan', 'green', 'yellow', 'orange', 'red',
  ]);
});

test('the story names the cancelled colour of a purple film', () => {
  const s = story(fringeWavelengths(SOAP_FILM, 0, 207));
  assert.match(s, /falls 551 nm behind/);
  assert.match(s, /cancel for green at 551 nm/);
  assert.match(s, /turned over/);
});

test('the story calls a 10 nm film black and a 50 nm film a blue-cast grey', () => {
  assert.match(story(fringeWavelengths(SOAP_FILM, 0, 10)), /looks black/);
  const s = story(fringeWavelengths(SOAP_FILM, 0, 50));
  assert.match(s, /blue cast/);
  assert.doesNotMatch(s, /black/);
});

test('the story says a thick film mixes back towards white', () => {
  assert.match(story(fringeWavelengths(SOAP_FILM, 0, 1400)), /mixes back towards white/);
});

test('a film with both reflections alike says so', () => {
  const coating = { above: 1, film: 1.38, below: 1.52 };
  const f = fringeWavelengths(coating, 0, 100);
  assert.equal(f.flipped, false);
  assert.match(story(f), /turned over alike/);
});

test('the story says unequal reflections only partly cancel', () => {
  const coating = { above: 1, film: 1.38, below: 1.33 };
  const f = fringeWavelengths(coating, 0, 300);
  assert.equal(f.flipped, true);
  assert.match(story(f), /partly cancel/);
  assert.doesNotMatch(story(fringeWavelengths(SOAP_FILM, 0, 300)), /partly/);
});

test('durations read in seconds, minutes and hours', async () => {
  const { duration } = await import('../src/readout.js');
  assert.equal(duration(0.83), '0.8 s');
  assert.equal(duration(42.4), '42 s');
  assert.equal(duration(125), '2 min 5 s');
  assert.equal(duration(119.7), '2 min 0 s');
  assert.equal(duration(6240), '1 h 44 min');
});

test('the draining story follows the film from thick to black', async () => {
  const { drainStory } = await import('../src/readout.js');
  assert.match(drainStory({ foot: 3000, black: 0, done: false }), /freshly drawn/);
  assert.match(drainStory({ foot: 900, black: 0, done: false }), /slide down/);
  assert.match(drainStory({ foot: 120, black: 0.3, done: false }), /black film/);
  // A thin black strip at the top already gets the black-film sentence.
  assert.match(drainStory({ foot: 250, black: 0.0144, done: false }), /black film/);
  assert.match(drainStory({ foot: 35, black: 0.75, done: true }), /Three quarters/);
});

test('a vanishing oil film is grey, not black', async () => {
  const { FILMS } = await import('../src/films.js');
  const s = story(fringeWavelengths(FILMS.oil, 0, 0));
  assert.match(s, /plain grey/);
  assert.doesNotMatch(s, /black/);
  assert.match(story(fringeWavelengths(FILMS.oil, 0, 50)), /pale grey with a blue cast/);
});

test('a thick oil film is weakened in bands, not cancelled', async () => {
  const { FILMS } = await import('../src/films.js');
  const s = story(fringeWavelengths(FILMS.oil, 0, 1500));
  assert.match(s, /are weakened/);
  assert.match(story(fringeWavelengths(SOAP_FILM, 0, 1500)), /bands cancel/);
});
