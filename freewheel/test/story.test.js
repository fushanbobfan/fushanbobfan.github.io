import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK } from '../src/bike.js';
import { dominant, duration, speedText, story, verdict } from '../src/story.js';

test('durations read at a sensible precision', () => {
  assert.equal(duration(0.2213), '0.22 s');
  assert.equal(duration(3.456), '3.5 s');
  assert.equal(duration(42.4), '42 s');
  assert.equal(duration(500), 'more than 100 s');
  assert.equal(duration(Infinity), 'more than 100 s');
});

test('speed is given in m/s and km/h', () => {
  assert.equal(speedText(5), '5.0 m/s (18.0 km/h)');
});

test('each speed band gets its own verdict', () => {
  assert.equal(verdict(BENCHMARK, 0), 'fall');
  assert.equal(verdict(BENCHMARK, 1), 'fall');
  assert.equal(verdict(BENCHMARK, 3), 'fall', 'a wobble that grows 100 times per swing is a fall');
  assert.equal(verdict(BENCHMARK, 4), 'weave');
  assert.equal(verdict(BENCHMARK, 4.2), 'weave');
  assert.equal(verdict(BENCHMARK, 5), 'stable');
  assert.equal(verdict(BENCHMARK, 8), 'capsize');
  assert.equal(verdict(BENCHMARK, 5, true), 'locked');
});

test('the locked bike falls at the stick rate sqrt(g * 80.95 / 80.817)', () => {
  const rate = dominant(BENCHMARK, 5, true).re;
  assert.ok(Math.abs(rate - Math.sqrt((9.81 * 80.95) / 80.81722)) < 1e-12);
  assert.match(story(BENCHMARK, 5, true), /doubles every 0\.22 s, at any speed/);
});

test('the stories name the right numbers', () => {
  assert.match(story(BENCHMARK, 5), /rights itself.*halving every 2\.1 s/);
  assert.match(story(BENCHMARK, 4), /weaves.*Only between 4\.3 and 6\.0 m\/s/);
  assert.match(story(BENCHMARK, 0), /falls over\. It is too slow/);
  assert.match(story(BENCHMARK, 8), /falls over, but slowly/);
});
