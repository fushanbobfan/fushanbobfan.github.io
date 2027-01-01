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

test('a spot picked on the map moves the sliders, for each of the three maps', () => {
  reset();
  assert.match(byId.saved.textContent, /^From 75 cm the butter stays up with its middle 0\.95 to 2\.63 cm/);
  for (const button of byId.axes.children) {
    reset();
    button.dispatch('click');
    assert.deepEqual(byId.axes.children.map((b) => b.attributes['aria-pressed'] === 'true'), byId.axes.children.map((b) => b === button));
    byId.map.dispatch('pointerdown', { clientX: 530, clientY: 215, pointerId: 1, button: 0 });
    assert.equal(byId.height.value, '150');
    assert.notEqual(Number(byId[button.value].value), STARTS[button.value]);
    byId.map.dispatch('pointermove', { clientX: 530, clientY: 410, pointerId: 2 });
    assert.equal(byId.height.value, '150');
    byId.map.dispatch('pointermove', { clientX: 530, clientY: 410, pointerId: 1 });
    assert.equal(byId.height.value, '5');
    byId.map.dispatch('pointerup', { pointerId: 1 });
  }
  reset();
});

test('two hundred breakfasts follow the height, the push and the button', () => {
  reset();
  const count = () => {
    const [, down, share] = byId.tally.textContent.match(/^(\d+) of 200 slices land on their butter from \d+ cm, which is (\d+)%\.$/);
    assert.equal(Math.round(down / 2), Number(share));
    return Number(down);
  };
  assert.ok(count() > 150);
  const first = count();
  byId.again.dispatch('click');
  assert.notEqual(count(), first);
  set('hardest', 200);
  assert.ok(count() < 100);
  set('hardest', 0);
  assert.equal(byId['hardest-value'].textContent, 'no push at all');
  set('height', 30);
  assert.equal(count(), 200);
  set('hardest', 50);
  reset();
});
