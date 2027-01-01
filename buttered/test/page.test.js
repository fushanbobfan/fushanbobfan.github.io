// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, page } from './dom.js';

await import('../src/main.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const STARTS = { height: 75, out: 0.5, speed: 0, size: 10, rub: 25 };
const reset = () => Object.entries(STARTS).forEach(([id, value]) => set(id, value));
let clock = 0;
const tick = (after) => { const next = page.frame; page.frame = null; next(clock += after); };

test('the page opens on a slice that has landed on its butter', () => {
  assert.match(byId.landed.textContent, /^Butter side down\. It has turned 233°/);
  assert.match(byId.edge.textContent, /^It tips by 13° before it starts to slide/);
  assert.equal(byId.moment.value, '1000');
});

test('every slider works over its whole range', () => {
  for (const id of Object.keys(STARTS)) {
    reset();
    const [low, high] = [Number(byId[id].min), Number(byId[id].max)];
    for (let i = 0; i <= 20; i += 1) {
      set(id, low + ((high - low) * i) / 20);
      assert.match(byId.landed.textContent, /^Butter side (up|down)\. It has (turned|tipped by only) \d+° .* \d\.\d\d s/, `${id} ${i}`);
      assert.doesNotMatch(byId.edge.textContent, /NaN|null/);
    }
  }
});

test('a slice never hangs out past its own end', () => {
  reset();
  set('size', 2);
  assert.equal(byId.out.max, '0.8');
  set('size', 20);
  assert.equal(byId.out.max, '8');
  reset();
});

test('the fall plays to its end, slowed down or not', () => {
  reset();
  for (const [slow, least, most] of [[true, 4, 6], [false, 0.6, 0.9]]) {
    byId.slow.checked = slow;
    byId.drop.dispatch('click');
    tick(0);
    assert.equal(byId['moment-value'].textContent, '0.00 s');
    let frames = 0;
    while (page.frame && frames < 1000) {
      tick(1000 / 60);
      frames += 1;
    }
    assert.ok(frames / 60 > least && frames / 60 < most, `${frames}`);
    assert.equal(byId.moment.value, '1000');
  }
});

test('the moment can be set by hand, and a slider stops the film', () => {
  byId.drop.dispatch('click');
  tick(0);
  set('moment', 500);
  assert.equal(page.frame, null);
  assert.match(byId['moment-value'].textContent, /^0\.3/);
  byId.drop.dispatch('click');
  set('height', 90);
  assert.equal(page.frame, null);
  page.redraw();
});
