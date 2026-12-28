// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENE, heightOf, placing } from '../src/draw.js';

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
  const rest = `${m[1]} ${m[3]}`;
  byId[m[2]] = element({ value: (rest.match(/\bvalue="([^"]*)"/) || [])[1], disabled: /\bdisabled\b/.test(rest) });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let frame = null;
globalThis.requestAnimationFrame = (fn) => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
let still = false;
globalThis.matchMedia = (query) => ({ get matches() { return still && query.includes('reduced-motion'); }, addEventListener() {} });

globalThis.addEventListener = () => {};

await import('../src/main.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const run = (from, to) => { for (let t = from; t <= to && frame; t += 16) { const next = frame; frame = null; next(t); } };
const touch = (type, x, y, pointerId = 1) => byId.scene.dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 });

test('the page opens on five bricks at their limit', () => {
  assert.match(byId.reach.textContent, /^5 bricks reach 1\.14 .*No stack of 5/);
  assert.match(byId.seam.textContent, /nothing to spare/);
  assert.match(byId.clear.textContent, /No part of the top brick/);
  assert.equal(byId.costs.children.length, 6);
  assert.match(byId.costs.children[0].innerHTML, /1 brick length<.*>4</);
});

test('leaning past the limit brings it down, and it can be put back', () => {
  set('share', 90);
  set('share', 105);
  assert.match(byId.reach.textContent, /came apart/);
  run(0, 20000);
  assert.equal(frame, null);
  byId.restore.dispatch('click');
  assert.match(byId.reach.textContent, /reach 1\.03/);
  assert.equal(byId.share.value, '90');
  assert.equal(byId['share-value'].textContent, '90% of the limit');
});

test('putting it back brings back the number of bricks too', () => {
  set('share', 105);
  set('bricks', 12);
  byId.restore.dispatch('click');
  assert.equal(byId.bricks.value, '5');
  assert.equal(byId['share-value'].textContent, '90% of the limit');
  set('step', 75);
  assert.equal(byId['share-value'].textContent, 'by hand');
  byId.restore.dispatch('click');
  assert.equal(byId['share-value'].textContent, '90% of the limit');
});

test('one brick is pushed by its slider', () => {
  set('share', 0);
  assert.match(byId.reach.textContent, /nothing past the edge/);
  set('chosen', 2);
  set('step', 20);
  assert.match(byId.reach.textContent, /reach 0\.20/);
  assert.equal(byId['share-value'].textContent, 'by hand');
  assert.match(byId.seam.textContent, /^The top 2 bricks balance on the brick below, 30\.0%/);
});

test('fewer bricks keep a chosen brick within the stack', () => {
  set('chosen', 5);
  set('bricks', 3);
  assert.equal(byId.chosen.value, '3');
  assert.equal(byId.chosen.max, '3');
});

test('a drag pushes a brick with everything on it, until it falls', () => {
  set('bricks', 3);
  set('share', 0);
  const place = placing(3);
  const [x, y] = [place.px(-0.5), place.py(heightOf(1, 3))];
  touch('down', x, y);
  touch('move', x + 0.3 * place.scale, y);
  assert.match(byId.reach.textContent, /reach 0\.30/);
  touch('move', x + 0.6 * place.scale, y, 2);
  assert.match(byId.reach.textContent, /reach 0\.30/);
  touch('move', x + 0.6 * place.scale, y);
  assert.match(byId.reach.textContent, /^The weight of the top 2 bricks .*tipped over/);
  // The drag is over once they fall.
  touch('move', x, y);
  assert.match(byId.reach.textContent, /tipped over/);
  byId.restore.dispatch('click');
  assert.match(byId.reach.textContent, /reach 0\.30/);
  touch('move', x, y);
  assert.match(byId.reach.textContent, /reach 0\.30/);
});

test('without motion the bricks are down at once', () => {
  still = true;
  frame = null;
  set('share', 105);
  assert.match(byId.reach.textContent, /came apart/);
  assert.equal(frame, null);
  still = false;
});

test('the picture is as wide as the drawing expects', () => {
  assert.equal(byId.scene.width, SCENE.width);
});
