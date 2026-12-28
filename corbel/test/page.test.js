// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENE, YARD, heightOf, placing } from '../src/draw.js';
import { THICK } from '../src/fall.js';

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

const onWindow = {};
globalThis.addEventListener = (type, fn) => { onWindow[type] = fn; };
globalThis.location = { hash: '', href: 'page' };
globalThis.history = { replaceState: (_, __, hash) => { location.hash = hash; } };
let copied = 0;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => { copied += 1; } } } });

await import('../src/main.js');
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const run = (from, to) => { for (let t = from; t <= to && frame; t += 16) { const next = frame; frame = null; next(t); } };
const touch = (type, x, y, pointerId = 1, on = 'scene') => byId[on].dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 });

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

const click = (id) => byId[id].dispatch('click');
const from = (key) => byId.piles.children.find((button) => button.value === key).dispatch('click');
const spot = (x, row) => [YARD.px(x), YARD.py((row + 0.5) * THICK)];
const yard = (type, x, row) => touch(type, ...spot(x, row), 1, 'yard');

test('the second picture opens on three bricks that reach a whole length', () => {
  assert.match(byId.pile.textContent, /^3 bricks reach 1\.00 .*only reach 0\.92/);
  assert.equal(byId['pick-value'].textContent, '3 of 3');
  assert.equal(byId['slide-value'].textContent, '0.500');
});

test('a brick in the hand holds the rest up until it is let go', () => {
  frame = null;
  yard('down', 0.5, 1);
  yard('move', 0.8, 1);
  assert.match(byId.pile.textContent, /Let go and it falls/);
  assert.equal(frame, null);
  yard('move', 0.4, 1);
  assert.match(byId.pile.textContent, /reach 1\.00/, 'it stops against its neighbour');
  // Take the counterweight away and the other one tips.
  yard('up', 0.4, 1);
  yard('down', -0.5, 1);
  yard('move', -2, 0);
  yard('up', -2, 0);
  assert.match(byId.pile.textContent, /came/);
  click('rebuild');
  assert.match(byId.pile.textContent, /reach 1\.00/);
});

test('bricks can be added, moved by the controls and taken away', () => {
  from('two');
  click('add');
  assert.equal(byId['pick-value'].textContent, '4 of 4');
  set('slide', -50);
  click('raise');
  set('slide', -50);
  assert.match(byId.pile.textContent, /^4 bricks reach 1\.00/);
  set('pick', 2);
  assert.match(byId.load.textContent, /in row 2, carries the weight of 1\.00 brick/);
  click('remove');
  assert.match(byId.pile.textContent, /came/);
  for (let i = 0; i < 5; i += 1) click('remove');
  assert.match(byId.pile.textContent, /Put a brick/);
  set('slide', 10);
  click('raise');
  click('add');
  assert.match(byId.pile.textContent, /^One brick, and nothing/);
  for (let i = 0; i < 30; i += 1) click('add');
  assert.match(byId.pile.textContent, /^16 bricks/);
  assert.match(byId.load.textContent, /all there are/);
});

test('a control takes the brick out of the hand', () => {
  from('two');
  yard('down', 0.5, 1);
  yard('move', 0.52, 1);
  set('pick', 1);
  yard('move', -2, 0);
  assert.equal(byId['pick-value'].textContent, '1 of 3');
  assert.equal(byId['slide-value'].textContent, '0.000');
});

test('a drag the browser cancels leaves the pile as it was', () => {
  from('two');
  yard('down', 0.5, 1);
  yard('move', 0.8, 1);
  yard('cancel', 0.8, 1);
  assert.match(byId.pile.textContent, /reach 1\.00/);
});

test('a finger scrolls the page unless it is on a brick', () => {
  let kept = 0;
  const finger = (x, row) => byId.yard.dispatch('touchstart', { touches: [{ clientX: spot(x, row)[0], clientY: spot(x, row)[1] }], preventDefault: () => { kept += 1; } });
  finger(0.5, 1);
  assert.equal(kept, 1);
  finger(2, 5);
  assert.equal(kept, 1);
});

test('the search ends on a pile that reaches further, and any other control stops it', () => {
  from('two');
  for (let i = 0; i < 4; i += 1) click('add');
  click('search');
  assert.equal(byId.search.textContent, 'Stop searching');
  run(0, 40 * 16);
  assert.match(byId.tries.textContent, /piles tried.*best known for 7 bricks/);
  set('pick', 1);
  assert.equal(byId.search.textContent, 'Search for a longer reach');
  assert.equal(frame, null);
  assert.ok(Number(byId.pile.textContent.match(/reach ([\d.]+)/)[1]) > 1);
  assert.equal(byId['pick-value'].textContent, '7 of 7');
  assert.equal(byId.pick.value, '7');
});

test('a pile that is down is stood up again before the search', () => {
  from('two');
  from('triangle');
  assert.match(byId.pile.textContent, /came/);
  click('search');
  assert.equal(byId.search.textContent, 'Stop searching');
  click('search');
  assert.match(byId.pile.textContent, /^3 bricks reach/);
});

test('a link brings the pile back', async () => {
  from('five');
  click('copy');
  await new Promise((done) => { setTimeout(done); });
  assert.equal(copied, 1);
  assert.equal(byId.taken.textContent, 'Link copied.');
  const { hash } = location;
  from('two');
  location.hash = hash;
  onWindow.hashchange();
  assert.match(byId.pile.textContent, /^5 bricks reach 1\.30/);
});

test('a link to a pile that is down leads to the last one that stood, and none to an empty table', () => {
  from('two');
  set('pick', 1);
  click('remove');
  assert.match(byId.pile.textContent, /came/);
  click('copy');
  onWindow.hashchange();
  assert.match(byId.pile.textContent, /^3 bricks reach 1\.00/);
  const { hash } = location;
  for (let i = 0; i < 3; i += 1) click('remove');
  click('copy');
  assert.equal(location.hash, hash);
  assert.match(byId.taken.textContent, /no pile/);
});

test('a search that cannot start says so, and lets go of the brick in the hand', () => {
  from('two');
  yard('down', 0, 0);
  yard('move', -2, 0);
  click('search');
  assert.match(byId.pile.textContent, /came/);
  assert.match(byId.load.textContent, /only start from a pile that stands/);
  yard('up', -2, 0);
  click('rebuild');
  click('remove');
  click('rebuild');
  assert.match(byId.pile.textContent, /^3 bricks/);
});

test('the count of a search goes when the pile changes', () => {
  from('two');
  click('add');
  click('search');
  run(0, 5 * 16);
  if (byId.search.textContent === 'Stop searching') click('search');
  assert.match(byId.tries.textContent, /piles tried/);
  click('add');
  assert.equal(byId.tries.textContent, '');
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
