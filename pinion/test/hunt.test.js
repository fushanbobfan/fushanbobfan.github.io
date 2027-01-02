import { test } from 'node:test';
import assert from 'node:assert/strict';
import { again, huntText, met, shared, struck } from '../src/hunt.js';
import { WEAR, squares } from '../src/wear.js';
import { byId, page } from './dom.js';

await import('../src/pairs.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};

test('two wheels turned tooth by tooth meet the pairs that the formula counts', () => {
  for (let a = 12; a <= 40; a += 1) {
    for (let b = 12; b <= 40; b += 1) {
      const seen = new Set();
      let [left, right] = [0, 0];
      do {
        seen.add(left * 100 + right);
        left = left + 1 === a ? 0 : left + 1;
        right = right + 1 === b ? 0 : right + 1;
      } while (left || right);
      assert.equal(again(a, b), seen.size);
      const all = met(a, b, 1e6);
      assert.ok(all.every(([l, r]) => seen.has(l * 100 + r)) && all.length === seen.size);
      const hits = struck(a, b, 1e6);
      assert.equal(hits.length, b / shared(a, b));
      assert.equal(new Set(hits).size, hits.length);
    }
  }
});

test('one tooth more sends the chipped tooth to every other', () => {
  assert.deepEqual(struck(20, 30, 1e6), [0, 20, 10]);
  assert.deepEqual(struck(20, 30, 20), [0]);
  assert.equal(struck(20, 31, 1e6).length, 31);
});

test('the sentences fit all numbers', () => {
  assert.equal(huntText(20, 30).first, 'The chipped tooth strikes only 3 of the 30 teeth, and after 3 turns it begins again.');
  assert.equal(huntText(20, 30).second, 'In 1000 turns each of them takes about 333 blows. 60 of the 600 possible pairs ever meet.');
  assert.match(huntText(20, 31).first, /every one of the 31 teeth, and after 31 turns/);
  assert.match(huntText(24, 12).first, /only one of the 12 teeth, and after one turn/);
  assert.match(huntText(24, 12).second, /^In 1000 turns that tooth takes 1000 blows/);
});

test('the sliders set the numbers, and the run ends when all pairs have met', () => {
  assert.equal(byId['gone-value'].textContent, '3 of 3');
  set('b', 31);
  assert.equal(byId.gone.max, '620');
  assert.equal(byId['gone-value'].textContent, '31 of 31');
  set('gone', 50);
  assert.equal(byId['gone-value'].textContent, '2.5 of 31');
  byId.run.dispatch('click');
  let clock = 0;
  let frames = 0;
  while (page.frame && frames < 1000) {
    const next = page.frame;
    page.frame = null;
    next(clock += 1000 / 60);
    frames += 1;
  }
  assert.ok(Math.abs(frames / 60 - 8) < 0.1, `${frames}`);
  assert.equal(byId['gone-value'].textContent, '31 of 31');
  assert.equal(byId.run.textContent, 'Run from the start');
});

test('the table keeps clear of the wheel and inside the picture', () => {
  for (const [a, b] of [[12, 12], [12, 40], [40, 12], [40, 40]]) {
    const { size, x, y } = squares(a, b);
    assert.ok(x - 32 > WEAR.wheel.x + WEAR.wheel.r && x + size * b <= WEAR.width - 10);
    assert.ok(y >= 30 && y + size * a <= WEAR.height - 10);
  }
});
