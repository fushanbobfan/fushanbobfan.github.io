// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, page } from './dom.js';

await import('../src/main.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const STARTS = { left: 16, right: 24, apart: 0 };
const reset = () => Object.entries(STARTS).forEach(([id, value]) => set(id, value));
const shapes = byId.shapes.children;
let clock = 0;
const tick = (after) => { const next = page.frame; page.frame = null; next(clock += after); };

test('the page opens on curved teeth that run evenly', () => {
  assert.match(byId.runs.textContent, /evenly/);
  assert.match(byId.touch.textContent, /^One turn of the left wheel makes 0\.667 turns of the right one\. On average 1\.\d\d pairs/);
  assert.equal(byId['turned-value'].textContent, '0.0°');
});

test('every shape works over the whole range of the sliders', () => {
  for (const button of shapes) {
    button.dispatch('click');
    assert.deepEqual(shapes.map((b) => b.attributes['aria-pressed'] === 'true'), shapes.map((b) => b === button));
    for (const id of Object.keys(STARTS)) {
      reset();
      const [low, high] = [Number(byId[id].min), Number(byId[id].max)];
      for (let i = 0; i <= 4; i += 1) {
        set(id, Math.round(low + ((high - low) * i) / 4));
        const words = byId.runs.textContent + byId.touch.textContent;
        assert.match(words, /evenly|(slows to \d\d% of its average speed|stops, .*,) and hurries to 1\d\d%/, `${button.value} ${id} ${i}`);
        assert.doesNotMatch(words, /NaN|Infinity|null|-\d/);
        if (button.value !== 'curved') assert.doesNotMatch(words, /evenly/);
      }
    }
  }
  reset();
  shapes[0].dispatch('click');
});

test('the wheels turn at the same pace whatever the frame rate, and stop', () => {
  const after = [60, 144].map((rate) => {
    set('turned', 0);
    byId.play.dispatch('click');
    assert.equal(byId.play.textContent, 'Stop');
    tick(0);
    for (let n = 0; n < rate; n += 1) tick(1000 / rate);
    byId.play.dispatch('click');
    assert.equal(page.frame, null);
    return Number(byId.turned.value);
  });
  // 0.8 teeth of 16 in a second.
  for (const degrees of after) assert.ok(Math.abs(degrees - 18) < 0.11, `${after}`);
});

test('dragging turns the left wheel, and stops it first', () => {
  set('turned', 0);
  byId.play.dispatch('click');
  byId.wheels.dispatch('pointerdown', { clientX: 400, clientY: 210, pointerId: 1, button: 0 });
  assert.equal(page.frame, null);
  byId.wheels.dispatch('pointermove', { clientX: 400, clientY: 150, pointerId: 1 });
  assert.ok(Number(byId.turned.value) > 5 && Number(byId.turned.value) < 90, byId.turned.value);
  byId.wheels.dispatch('pointermove', { clientX: 400, clientY: 210, pointerId: 1 });
  byId.wheels.dispatch('pointermove', { clientX: 400, clientY: 270, pointerId: 1 });
  assert.ok(Number(byId.turned.value) > 270, byId.turned.value);
  byId.wheels.dispatch('pointerup', { pointerId: 1 });
  page.redraw();
});

// Where the right wheel has its mark, as an angle. Each wheel is drawn with seven circles, the mark last.
function mark() {
  page.arcs.length = 0;
  page.redraw();
  const [hub, spot] = [page.arcs[12], page.arcs[13]];
  return Math.atan2(spot[1] - hub[1], spot[0] - hub[0]);
}
const moved = (from, to) => Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from)));

test('the right wheel does not jump when the left one is dragged past its left side', () => {
  reset();
  set('turned', 0);
  const before = mark();
  byId.wheels.dispatch('pointerdown', { clientX: 60, clientY: 209, pointerId: 1, button: 0 });
  byId.wheels.dispatch('pointermove', { clientX: 60, clientY: 211, pointerId: 1 });
  assert.ok(moved(before, mark()) > 0.001 && moved(before, mark()) < 0.1, `${moved(before, mark())}`);
  byId.wheels.dispatch('pointerup', { pointerId: 1 });
});

test('the right wheel does not jump when the slider comes back from its end, or in the middle of a later turn', () => {
  reset();
  for (const [from, to] of [[byId.turned.max, 359.8], [100, 101]]) {
    set('turned', from);
    const before = mark();
    set('turned', to);
    assert.ok(moved(before, mark()) < 0.02, `${from} ${moved(before, mark())}`);
  }
});

test('the slider never shows a place that it cannot hold', () => {
  reset();
  set('turned', 359.9);
  byId.play.dispatch('click');
  tick(0);
  for (let n = 0; n < 40; n += 1) {
    tick(1);
    assert.ok(Number(byId.turned.value) <= Number(byId.turned.max), byId.turned.value);
  }
  byId.play.dispatch('click');
});
