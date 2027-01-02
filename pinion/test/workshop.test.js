// The page's second part, run against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byId, page } from './dom.js';
import { blank, carved, neck } from '../src/cut.js';
import { CUTTER, rolls, stage } from '../src/cutter.js';

await import('../src/workshop.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
let clock = 0;
const tick = (after) => { const next = page.frame; page.frame = null; next(clock += after); };

test('the page tells what the corners carve away, for every number of teeth', () => {
  for (let teeth = 6; teeth <= 40; teeth += 1) {
    set('cut-teeth', teeth);
    const words = byId.carved.textContent;
    assert.match(words, teeth < 14 ? /dig into the feet/ : /stays as the sides/, `${teeth}`);
    assert.equal(/neck, \d\d% as wide/.test(words), teeth <= 10, `${teeth} ${words}`);
    assert.equal(byId['done-value'].textContent, `${teeth} of ${teeth} teeth`);
  }
});

test('the neck of six teeth in the text', () => {
  const text = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.ok(text.includes(`At six, the teeth stand on necks ${Math.round(100 * neck(blank(6)))}% as wide`));
});

test('the table in the README', () => {
  const table = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const teeth of [6, 8, 10]) {
    assert.ok(table.includes(`| ${teeth} | ${carved(blank(teeth)).toFixed(2)} mm | ${Math.round(100 * neck(blank(teeth)))}% |`), `${teeth}`);
  }
  assert.ok(carved(blank(14)) < 1e-5 && neck(blank(14)) === 1);
});

test('the cut runs once round and ends, or stops and goes on', () => {
  set('cut-teeth', 10);
  byId.cut.dispatch('click');
  tick(0);
  assert.equal(byId['done-value'].textContent, '0 of 10 teeth');
  for (let n = 0; n < 150; n += 1) tick(1000 / 60);
  assert.equal(byId['done-value'].textContent, '5 of 10 teeth');
  byId.cut.dispatch('click');
  assert.equal(page.frame, null);
  byId.cut.dispatch('click');
  tick(0);
  let frames = 0;
  while (page.frame && frames < 1000) {
    tick(1000 / 60);
    frames += 1;
  }
  assert.ok(Math.abs(frames - 150) <= 2, `${frames}`);
  assert.equal(byId['done-value'].textContent, '10 of 10 teeth');
  assert.equal(byId.cut.textContent, 'Cut a wheel');
});

test('the rack has passed every tooth at the end, and the wheel fits the picture', () => {
  for (const teeth of [6, 40]) {
    const wheel = blank(teeth);
    const list = rolls(wheel, teeth);
    assert.ok(Math.abs(list.at(-1) - 2 * Math.PI) < 1e-9);
    assert.ok(list.every((roll, n) => n === 0 || roll - list[n - 1] <= wheel.step / 16 + 1e-9));
    const { scale, x, y } = stage(wheel);
    assert.ok(x - wheel.tip * scale >= 0 && x + wheel.tip * scale <= CUTTER.stage);
    assert.ok(y + wheel.tip * scale <= CUTTER.height && y - (wheel.tip + 14) * scale >= 0);
  }
});
