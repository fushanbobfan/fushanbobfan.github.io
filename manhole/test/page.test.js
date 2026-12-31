// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '',
    children: [],
    attributes: {},
    ...attrs,
    setAttribute: (name, value) => { el.attributes[name] = value; },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, ...event })),
    append: (...kids) => el.children.push(...kids),
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: el.width, height: el.height }),
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<\w+\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  byId[m[2]] = element({ value: (`${m[1]} ${m[3]}`.match(/\bvalue="([^"]*)"/) || [])[1] });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let frame = null;
globalThis.requestAnimationFrame = (fn) => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };

let redraw = null;
globalThis.matchMedia = () => ({ matches: false, addEventListener: (_, fn) => { redraw = fn; } });

await import('../src/main.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const press = (value) => byId.shapes.children.find((button) => button.value === value).dispatch('click');
const touch = (type, on, x, y, pointerId = 1) => byId[on].dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 });
let clock = 0;
const tick = (after) => { const next = frame; frame = null; next(clock += after); };
const run = (seconds) => { for (let i = 0; i <= seconds * 50 && frame; i += 1) tick(20); };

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
  redraw();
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
  assert.equal(frame, null);
  assert.equal(byId.play.textContent, 'Roll it to and fro');
});

test('time in the background does not count, and a slider or a drag takes over', () => {
  set('turned', 0);
  byId.play.dispatch('click');
  tick(0);
  tick(60000);
  assert.equal(byId['turned-value'].textContent, '4°');
  set('turned', 10);
  assert.equal(frame, null);
  byId.play.dispatch('click');
  touch('down', 'rollers', 500, 100);
  assert.equal(frame, null);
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
  assert.equal(frame, null);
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

test('the bit starts over from the end, and stops for a slider or a square', () => {
  press('3');
  set('drilled', 360);
  byId.bore.dispatch('click');
  tick(0);
  tick(50);
  assert.equal(byId['drilled-value'].textContent, '2°');
  set('drilled', 30);
  assert.equal(frame, null);
  byId.bore.dispatch('click');
  press('square');
  assert.equal(frame, null);
  assert.equal(byId.drilled.disabled, true);
  press('3');
  assert.equal(byId.drilled.disabled, false);
});

test('rounding the corners changes how much is cut', () => {
  press('3');
  set('drilled', 360);
  set('round', 50);
  assert.match(byId.bored.textContent, /91\.8%/);
  set('round', 0);
  assert.match(byId.bored.textContent, /98\.8%/);
});
