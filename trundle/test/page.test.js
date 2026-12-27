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
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 400 }),
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<\w+\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const rest = `${m[1]} ${m[3]}`;
  byId[m[2]] = element({ value: (rest.match(/\bvalue="([^"]*)"/) || [])[1], checked: /\bchecked\b/.test(rest) });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let frame = null;
globalThis.requestAnimationFrame = (fn) => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
let still = false;
globalThis.matchMedia = (query) => ({ matches: still && query.includes('reduced-motion'), addEventListener() {} });

await import('../src/main.js');
const click = (id) => byId[id].dispatch('click');
const pick = (key) => byId.wheels.children.find((b) => b.value === key).dispatch('click');
const place = () => Number(byId.place.value);
const ground = (kind) => {
  byId.fitted.checked = kind === 'fitted';
  byId.flat.checked = kind === 'flat';
  byId[kind].dispatch('input');
};
const run = (from, to) => { for (let t = from; t <= to; t += 50) frame(t); };

test('the page opens on a square that rolls', () => {
  const pressed = byId.wheels.children.filter((b) => b.attributes['aria-pressed'] === 'true');
  assert.deepEqual(pressed.map((b) => b.value), ['square']);
  assert.equal(byId.roll.textContent, 'Stop');
  run(1000, 1500);
  assert.ok(place() > 5);
});

test('stop holds the cart and roll sends it on from there', () => {
  click('roll');
  assert.equal(frame, null);
  const before = place();
  click('roll');
  frame(90000);
  assert.equal(place(), before);
  run(90000, 90200);
  assert.ok(place() > before);
});

test('the triangle is stuck on its road and free on the flat', () => {
  pick('triangle');
  assert.match(byId.ride.textContent, /cannot really pass/);
  ground('flat');
  assert.match(byId.ride.textContent, /climbs 100%/);
  assert.equal(byId.pace.textContent, '');
  pick('round');
  assert.match(byId.ride.textContent, /stays level/);
  ground('fitted');
});

test('the slider puts the cart anywhere on a turn and stops it', () => {
  byId.place.value = '100';
  byId.place.dispatch('input');
  assert.equal(place(), 100);
  byId.place.value = '40';
  byId.place.dispatch('input');
  assert.equal(frame, null);
  assert.ok(Math.abs(place() - 40) < 1e-9);
});

test('a drag pulls the road along, one finger at a time', () => {
  const before = place();
  const touch = (type, clientX, pointerId = 1) => byId.scene.dispatch(`pointer${type}`, { clientX, pointerId, button: 0 });
  touch('down', 500);
  touch('move', 480);
  const after = place();
  assert.ok(after > before);
  touch('move', 100, 2);
  assert.equal(place(), after);
  touch('up', 480);
  touch('move', 300);
  assert.equal(place(), after);
});

test('with reduced motion the cart waits to be sent off', async () => {
  still = true;
  frame = null;
  await import('../src/main.js?still');
  assert.equal(frame, null);
  assert.equal(byId.roll.textContent, 'Roll');
});
