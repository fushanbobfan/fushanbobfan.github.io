import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WHEELS, wheelOf } from '../src/wheel.js';
import { noteText, paceText, rideText } from '../src/readout.js';

test('every wheel has something said about it', () => {
  for (const key of Object.keys(WHEELS)) assert.ok(noteText(key).length > 20, key);
});

test('the ride is described by what the axle does', () => {
  assert.match(rideText(wheelOf('square'), { flat: false, cut: false }), /dead level/);
  assert.match(rideText(wheelOf('square'), { flat: true, cut: false }), /climbs 41%/);
  assert.match(rideText(wheelOf('triangle'), { flat: false, cut: true }), /cannot really pass/);
  assert.match(rideText(wheelOf('triangle'), { flat: true, cut: true }), /climbs 100%/);
  assert.equal(rideText(wheelOf('round'), { flat: true, cut: false }), 'On flat ground the axle stays level.');
});

test('the uneven turning is the ratio of the longest radius to the shortest', () => {
  assert.match(paceText(wheelOf('square'), { flat: false }), /1\.41 times/);
  assert.match(paceText(wheelOf('focus'), { flat: false }), /3\.00 times/);
  assert.match(paceText(wheelOf('round'), { flat: false }), /steadily/);
  assert.equal(paceText(wheelOf('square'), { flat: true }), '');
});
