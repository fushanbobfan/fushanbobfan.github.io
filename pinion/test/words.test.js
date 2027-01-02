// The numbers that the page states in its text, read from the page itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MODULE, gear } from '../src/gear.js';
import { couple, cycle } from '../src/mesh.js';
import { even, speedText, summary } from '../src/readout.js';

const text = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
const found = (a, b, shape, apart = 0) => {
  return summary(cycle(couple(gear(a, shape), gear(b, shape), apart)));
};
const range = ({ least, most }) => `${Math.round(least * 100)}% to ${Math.round(most * 100)}%`;

test('the jerk of 12 and of 40 straight teeth', () => {
  assert.ok(text.includes(`12 straight, pointed teeth each go from ${range(found(12, 12, 'wedge'))}`));
  assert.ok(text.includes(`with 40 on each wheel it is ${range(found(40, 40, 'wedge'))}`));
});

test('the distance from tooth to tooth', () => {
  assert.ok(text.includes(`Each tooth is ${(MODULE * Math.PI).toFixed(1)} mm from the next`));
});

test('a few millimetres apart do no harm with any number of teeth, and the last stop of the slider does', () => {
  for (const [a, b] of [[12, 12], [12, 40], [26, 26], [40, 12], [40, 40]]) {
    assert.ok(even(found(a, b, 'curved', 3)), `${a} ${b}`);
    assert.ok(!even(found(a, b, 'curved', 10)), `${a} ${b}`);
  }
});

test('the page says so when the right wheel stops on the end of a tooth', () => {
  assert.match(speedText(found(12, 40, 'peg', 6)), /stops, resting on the end of a tooth, and hurries to 1\d\d% of its average speed\.$/);
  assert.doesNotMatch(speedText(found(12, 40, 'peg')), /stops/);
});
