import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WHEELS, wheelOf } from '../src/wheel.js';
import { heights } from '../src/road.js';
import { ROADS } from '../src/shapes.js';
import { noteText, paceText, passText, rideText, roadText } from '../src/readout.js';

test('every wheel has something said about it', () => {
  for (const key of Object.keys(WHEELS)) assert.ok(noteText(key).length > 20, key);
});

const ride = (key, flat, cut) => rideText({ flat, cut, height: heights(wheelOf(key)) });

test('the ride is described by what the axle does', () => {
  assert.match(ride('square', false, false), /dead level/);
  assert.match(ride('square', true, false), /climbs 41%/);
  assert.match(ride('triangle', false, true), /cannot really pass/);
  assert.match(ride('triangle', true, true), /climbs 100%/);
  assert.equal(ride('round', true, false), 'On flat ground the axle stays level.');
});

test('the uneven turning is the ratio of the longest radius to the shortest', () => {
  assert.match(paceText(wheelOf('square'), { flat: false }), /1\.41 times/);
  assert.match(paceText(wheelOf('focus'), { flat: false }), /3\.00 times/);
  assert.match(paceText(wheelOf('round'), { flat: false }), /steadily/);
  assert.equal(paceText(wheelOf('square'), { flat: true }), '');
});

test('every road has something said about it, and one wave a turn is called an ellipse', () => {
  for (const shape of Object.keys(ROADS)) assert.ok(roadText(shape, 4).length > 20, shape);
  assert.match(roadText('waves', 1), /the wheel is an ellipse/);
  assert.match(roadText('waves', 3), /3 soft lobes/);
  assert.notEqual(passText(true), passText(false));
});
