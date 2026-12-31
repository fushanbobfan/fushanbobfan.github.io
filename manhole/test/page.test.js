// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evenShape, evenTurns } from '../src/shape.js';
import { onEdit } from '../src/draw.js';
import { fromHash, toHash } from '../src/link.js';
import { shuffle } from '../src/own.js';
import { byId, onWindow, page } from './dom.js';

await import('../src/main.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const press = (value) => byId.shapes.children.find((button) => button.value === value).dispatch('click');
const touch = (type, on, x, y, pointerId = 1) => byId[on].dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 });
let clock = 0;
const tick = (after) => { const next = page.frame; page.frame = null; next(clock += after); };
const run = (seconds) => { for (let i = 0; i <= seconds * 50 && page.frame; i += 1) tick(20); };

test('the page opens on three corners that cannot fall in', () => {
  assert.match(byId.falls.textContent, /^It cannot fall in/);
  assert.match(byId.shape.textContent, /10% less than a circle/);
  assert.match(byId.plank.textContent, /60\.0 cm up/);
  assert.equal(byId.shapes.children[0].attributes['aria-pressed'], 'true');
});

test('every slider stays in agreement with what is said', () => {
  for (const value of ['3', '5', '7', '9']) {
    press(value);
    for (let i = 0; i <= 180; i += 15) {
      set('stood', i);
      set('way', 180 - i);
      set('turned', i - 90);
      assert.match(byId.falls.textContent, /^It cannot fall in/);
      assert.match(byId.plank.textContent, /60\.0 cm up/);
      assert.equal(byId['turned-value'].textContent, `${i - 90}°`);
    }
  }
  set('round', 100);
  assert.doesNotMatch(byId.shape.textContent, /less than/);
});

test('the best way in works for the square only', () => {
  press('3');
  byId.best.dispatch('click');
  assert.match(byId.falls.textContent, /^It cannot fall in/);
  press('square');
  set('stood', 0);
  set('way', 0);
  assert.match(byId.falls.textContent, /does not fall in this way/);
  byId.best.dispatch('click');
  assert.match(byId.falls.textContent, /^It falls in/);
  assert.equal(byId.way.value, '45');
  assert.equal(byId.round.disabled, true);
});

test('a drag turns the bar or the cover', () => {
  set('way', 0);
  set('stood', 0);
  touch('down', 'cover', 430, 210);
  touch('move', 'cover', 330, 110);
  touch('up', 'cover', 330, 110);
  assert.equal(byId.way.value, '90');
  assert.equal(byId.stood.value, '0');
  touch('down', 'cover', 895, 200);
  touch('move', 'cover', 865, 130, 2);
  assert.equal(byId.stood.value, '0');
  touch('move', 'cover', 865, 270);
  assert.equal(byId.stood.value, '45');
  touch('up', 'cover', 865, 270);
});

test('a drag past the start turns the cover on without turning it over', () => {
  set('stood', 0);
  touch('down', 'cover', 865, 270);
  touch('move', 'cover', 895, 200);
  touch('up', 'cover', 895, 200);
  assert.equal(byId.stood.value, '315');
});

test('a change to dark colours draws everything again', () => {
  byId.falls.textContent = '';
  byId.plank.textContent = '';
  byId.bored.textContent = '';
  page.redraw();
  assert.notEqual(byId.falls.textContent, '');
  assert.notEqual(byId.plank.textContent, '');
  assert.notEqual(byId.bored.textContent, '');
});

test('a drag rolls the plank', () => {
  press('3');
  set('turned', 0);
  touch('down', 'rollers', 500, 100);
  touch('move', 'rollers', 500 + 120, 100);
  assert.equal(byId['turned-value'].textContent, '57°');
  touch('move', 'rollers', 5000, 100);
  assert.equal(byId['turned-value'].textContent, '90°');
  touch('up', 'rollers', 5000, 100);
});

test('the button rolls it until it is pressed again', () => {
  set('turned', 0);
  byId.play.dispatch('click');
  assert.equal(byId.play.textContent, 'Stop');
  run(1.75);
  assert.equal(byId['turned-value'].textContent, '90°');
  byId.play.dispatch('click');
  assert.equal(page.frame, null);
  assert.equal(byId.play.textContent, 'Roll it to and fro');
});

test('time in the background does not count, and a slider or a drag takes over', () => {
  set('turned', 0);
  byId.play.dispatch('click');
  tick(0);
  tick(60000);
  assert.equal(byId['turned-value'].textContent, '4°');
  set('turned', 10);
  assert.equal(page.frame, null);
  byId.play.dispatch('click');
  touch('down', 'rollers', 500, 100);
  assert.equal(page.frame, null);
  touch('up', 'rollers', 500, 100);
});

test('the bit turns once by its button and stops', () => {
  press('3');
  set('round', 0);
  set('drilled', 0);
  assert.match(byId.bored.textContent, /still cutting/);
  byId.bore.dispatch('click');
  tick(0);
  for (let i = 0; i < 90; i += 1) tick(50);
  assert.equal(byId['drilled-value'].textContent, '180°');
  assert.match(byId.bored.textContent, /98\.8%/);
  run(10);
  assert.equal(byId['drilled-value'].textContent, '360°');
  assert.equal(byId.bore.textContent, 'Turn it');
  assert.equal(page.frame, null);
});

test('a square bit cannot be turned', () => {
  press('square');
  assert.equal(byId.bore.disabled, true);
  assert.equal(byId.drilled.value, '0');
  press('7');
  assert.equal(byId.bore.disabled, false);
  set('drilled', 360);
  assert.match(byId.bored.textContent, /82\.3%/);
});

const chosen = () => byId.shapes.children.find((button) => button.attributes['aria-pressed'] === 'true').value;

test('a shape of your own is taken over by the rest of the page', () => {
  press('3');
  byId['start-7'].dispatch('click');
  assert.equal(chosen(), 'own');
  assert.equal(byId.corner.max, '7');
  assert.match(byId.rods.textContent, /^Each of the 7 lines is 60 cm long/);
  const even = byId.shape.textContent;
  set('corner', 3);
  for (let i = 0; i < 6; i += 1) byId.east.dispatch('click');
  assert.notEqual(byId.shape.textContent, even);
  assert.match(byId.falls.textContent, /^It cannot fall in/);
  assert.match(byId.plank.textContent, /60\.0 cm up/);
  set('drilled', 90);
  assert.match(byId.bored.textContent, /still cutting/);
  set('drilled', 360);
  assert.match(byId.bored.textContent, /After 360° there is nothing more to cut/);
});

test('a corner is dragged, and only by the finger that holds it', () => {
  byId['start-5'].dispatch('click');
  press('3');
  // The top corner of five.
  const top = [500, 210 - 285 * 0.5257];
  touch('down', 'own', ...top);
  assert.equal(chosen(), '3');
  let scrolls = true;
  byId.own.dispatch('touchstart', { preventDefault: () => { scrolls = false; } });
  assert.equal(scrolls, false);
  touch('move', 'own', top[0] + 20, top[1], 2);
  assert.equal(chosen(), '3');
  touch('move', 'own', top[0] + 20, top[1]);
  assert.equal(chosen(), 'own');
  const pulled = byId.shape.textContent;
  touch('up', 'own', top[0] + 20, top[1]);
  assert.equal(byId.shape.textContent, pulled);
  touch('move', 'own', 0, 0);
  assert.equal(byId.shape.textContent, pulled);
  touch('down', 'own', 20, 20);
  scrolls = true;
  byId.own.dispatch('touchstart', { preventDefault: () => { scrolls = false; } });
  assert.equal(scrolls, true);
});

test('a link brings the shape back', async () => {
  byId['start-9'].dispatch('click');
  byId.shuffle.dispatch('click');
  set('round', 12);
  const said = byId.shape.textContent;
  byId.copy.dispatch('click');
  await null;
  assert.equal(page.copied, 1);
  assert.equal(byId.taken.textContent, 'Copied.');
  press('square');
  assert.equal(byId.taken.textContent, '');
  onWindow.hashchange();
  assert.equal(chosen(), 'own');
  assert.equal(byId.round.value, '12');
  assert.equal(byId.shape.textContent, said);
  location.hash = '#shape=nonsense';
  onWindow.hashchange();
  assert.equal(byId.shape.textContent, said);
});

test('any chosen cover can be saved', async () => {
  set('round', 0);
  for (const kind of ['3', 'square', 'own']) {
    press(kind);
    byId.save.dispatch('click');
    const file = await page.saved.text();
    assert.equal((file.match(/A8\.000 8\.000/g) || []).length, { 3: 3, square: 0, own: 9 }[kind]);
    assert.match(file, /width="18cm" height="12cm" viewBox="0 0 18 12"/);
    assert.match(file, /M0\.5 11\.2v\.3m0-\.15h5m0/);
  }
  assert.equal(page.saves, 3);
});

// Where a corner's knob is, read off the shape that a link would hold.
function knob(corner) {
  byId.copy.dispatch('click');
  const { turns } = fromHash(location.hash);
  const { x, y } = evenShape(turns).arcs[corner];
  return onEdit([x, y], [0, 0]);
}

test('each arrow moves the orange corner its own way', () => {
  for (const [id, x, y] of [['west', -1, 0], ['east', 1, 0], ['north', 0, -1], ['south', 0, 1]]) {
    byId['start-5'].dispatch('click');
    set('corner', 2);
    // Two lines on is a corner that stays where it is.
    const seen = () => knob(1).map((place, axis) => place - knob(3)[axis]);
    const [u, v] = seen();
    for (let i = 0; i < 3; i += 1) byId[id].dispatch('click');
    const [s, t] = seen();
    assert.ok((s - u) * x + (t - v) * y > 5, id);
  }
});

test('a drag keeps the corner it took, whatever the slider says', () => {
  byId['start-7'].dispatch('click');
  set('corner', 1);
  const [x, y] = knob(4);
  touch('down', 'own', x, y);
  assert.equal(byId.corner.value, '5');
  touch('move', 'own', x + 6, y);
  set('corner', 2);
  const before = byId.shape.textContent;
  touch('move', 'own', x + 6, y);
  assert.equal(byId.shape.textContent, before);
  touch('up', 'own', x + 6, y);
});

test('touching a corner without moving it leaves the chosen cover alone', () => {
  byId['start-5'].dispatch('click');
  const [x, y] = knob(0);
  press('3');
  touch('down', 'own', x, y);
  touch('up', 'own', x, y);
  assert.equal(chosen(), '3');
});

test('shuffling changes the shape, and rounding applies to it', () => {
  byId['start-7'].dispatch('click');
  set('round', 0);
  const even = byId.shape.textContent;
  byId.shuffle.dispatch('click');
  const shuffled = byId.shape.textContent;
  assert.notEqual(shuffled, even);
  set('round', 60);
  assert.notEqual(byId.shape.textContent, shuffled);
  set('round', 0);
});

test('a corner that cannot go on says so', () => {
  byId['start-5'].dispatch('click');
  set('corner', 1);
  for (let i = 0; i < 200 && !/no further/.test(byId.rods.textContent); i += 1) byId.north.dispatch('click');
  assert.match(byId.rods.textContent, /no further that way/);
});

test('no knob leaves the picture, wherever a corner is dragged', () => {
  let state = 13;
  const random = () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  for (let i = 0; i < 40; i += 1) {
    const count = [5, 7, 9][i % 3];
    location.hash = toHash({ kind: 'own', round: 0, turns: shuffle(evenTurns(count), random) });
    onWindow.hashchange();
    const [x, y] = knob(i % count);
    touch('down', 'own', x, y);
    byId.own.dots = [];
    for (let k = 0; k < 8; k += 1) touch('move', 'own', 1000 * random(), 420 * random());
    touch('up', 'own', x, y);
    assert.ok(byId.own.dots.length > count);
    for (const [u, v] of byId.own.dots) assert.ok(u > 0 && u < 1000 && v > 0 && v < 420, `${u}, ${v}`);
  }
});

test('rounding the corners changes how much is cut', () => {
  press('3');
  set('drilled', 360);
  set('round', 50);
  assert.match(byId.bored.textContent, /91\.8%/);
  set('round', 0);
  assert.match(byId.bored.textContent, /98\.8%/);
});
