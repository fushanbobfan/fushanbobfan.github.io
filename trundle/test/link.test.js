import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WHEELS } from '../src/wheel.js';
import { SPOKES, settle } from '../src/own.js';
import { BUMPS, LAPS, STEEP, fromHash, toHash } from '../src/link.js';

const same = (state) => assert.deepEqual(fromHash(toHash(state)), state);

test('every kind of wheel comes back from its address', () => {
  for (const wheel of Object.keys(WHEELS)) same({ made: { wheel }, flat: false, laps: 1 });
  same({ made: { shape: 'zigzag', bumps: 8, steep: 40 }, flat: true, laps: 3 });
  same({ made: { spokes: Array.from({ length: SPOKES }, (_, k) => settle(0.35 + k * 0.0587)) }, flat: false, laps: 2 });
});

test('an address that makes no sense is turned away', () => {
  const spokes = (length, r) => `#spokes=${Array(length).fill(r).join('.')}`;
  for (const hash of ['', '#', '#wheel=toString', '#wheel=', '#road=waves', '#road=waves&bumps=7&height=20',
    '#road=waves&bumps=2&height=99', '#road=waves&bumps=2&height=1e1', spokes(23, 100), spokes(24, 10), spokes(24, 'x'), '#%E0%A4%A']) {
    assert.equal(fromHash(hash), null, hash);
  }
  assert.deepEqual(fromHash('#wheel=square&ground=lava&turns=9'), { made: { wheel: 'square' }, flat: false, laps: 1 });
});

test('the page offers what an address may hold', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const choices = (id) => [...html.match(new RegExp(`id="${id}">([\\s\\S]*?)</select>`))[1].matchAll(/<option[^>]*>(\d)/g)].map((m) => Number(m[1]));
  assert.deepEqual(choices('bumps'), BUMPS);
  assert.deepEqual(choices('laps'), LAPS);
  assert.match(html, new RegExp(`id="steep" type="range" min="${STEEP.least}" max="${STEEP.most}"`));
});
