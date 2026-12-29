// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PICTURES } from '../src/shapes.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '', children: [], attributes: {}, style: {}, width: 40, height: 30, fills: 0,
    ...attrs,
    setAttribute: (name, value) => { el.attributes[name] = value; },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, ...event })),
    append: (...kids) => el.children.push(...kids),
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: el.width, height: el.height }),
  };
  const blank = (width, height) => ({ data: new Uint8ClampedArray(width * height * 4), width, height });
  const ctx = {
    canvas: el,
    createImageData: blank,
    getImageData: (_x, _y, width, height) => blank(width, height),
    fill: () => { el.fills += 1; },
  };
  el.getContext = () => new Proxy(ctx, { get: (own, name) => own[name] ?? (() => {}), set: () => true });
  return el;
}

const byId = {};
for (const m of html.matchAll(/<(\w+)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const rest = `${m[2]} ${m[4]}`;
  const value = (rest.match(/\bvalue="([^"]*)"/) || [])[1];
  byId[m[3]] = element({ value, ...(m[3] === 'pad' ? { width: 420, height: 560 } : {}) });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let frames = [];
globalThis.requestAnimationFrame = (fn) => frames.push(fn);
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

await import('../src/main.js');
const next = () => { const run = frames; frames = []; run.forEach((fn) => fn()); };
next();
const set = (id, value) => { byId[id].value = String(value); byId[id].dispatch('input'); next(); };
const click = (el) => { el.dispatch('click'); next(); };
const touch = (id, type, x, y, pointerId = 1) => { byId[id].dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 }); next(); };
const padFills = () => { byId.pad.fills = 0; byId.up.dispatch('input'); next(); return byId.pad.fills; };

test('the page opens on the cat from the right place', () => {
  assert.match(byId.where.textContent, /right place/);
  assert.equal(byId['wide-value'].textContent, '6.6 cm across');
  assert.equal(byId.pictures.children.length, Object.keys(PICTURES).length);
  assert.equal(byId.pictures.children[0].attributes['aria-pressed'], 'true');
  assert.equal(byId.undo.disabled, true);
});

test('sliders start where the page says they do', () => {
  for (const [id, label] of [['turn', 'in front'], ['far', '40 cm'], ['high', '40 cm'], ['across', '33%'], ['up', '55%']]) {
    const value = byId[id].value;
    set(id, value);
    assert.equal(byId[`${id}-value`].textContent, label);
  }
});

test('walking round and coming back', () => {
  set('turn', -30);
  assert.equal(byId['turn-value'].textContent, '30° to the left');
  touch('view', 'down', 20, 15);
  touch('view', 'move', 10, 25);
  touch('view', 'move', 0, 0, 2);
  touch('view', 'up', 10, 25);
  touch('view', 'move', 40, 0);
  assert.equal(byId.turn.value, '-7');
  assert.equal(byId.high.value, '55');
  click(byId.place);
  assert.match(byId.where.textContent, /right place/);
  assert.equal(byId.turn.value, '0');
});

test('drawing a stroke on a blank sheet and taking it back', () => {
  click(byId.pictures.children[4]);
  assert.equal(byId.pictures.children[0].attributes['aria-pressed'], 'false');
  assert.equal(padFills(), 0);
  touch('pad', 'down', 100, 100);
  touch('pad', 'move', 200, 100);
  touch('pad', 'move', 201, 100);
  touch('pad', 'up', 201, 100);
  touch('pad', 'move', 300, 300);
  // Two round ends and a bar.
  assert.equal(padFills(), 3);
  assert.equal(byId.undo.disabled, false);
  click(byId.undo);
  assert.equal(padFills(), 0);
  assert.equal(byId.undo.disabled, true);
});

test('undo leaves a ready-made picture alone, and choosing it again drops the strokes', () => {
  click(byId.pictures.children[2]);
  const before = padFills();
  touch('pad', 'down', 100, 100);
  touch('pad', 'up', 100, 100);
  assert.equal(padFills(), before + 1);
  click(byId.pictures.children[2]);
  assert.equal(padFills(), before);
  click(byId.undo);
  assert.equal(padFills(), before);
});

test('a narrower mirror stretches less', () => {
  set('wide', 3);
  assert.match(byId.stretch.textContent, /17\.1 cm long on the paper/);
});

test('looking closer is a switch', () => {
  click(byId.closer);
  assert.equal(byId.closer.attributes['aria-pressed'], 'true');
  click(byId.closer);
  assert.equal(byId.closer.attributes['aria-pressed'], 'false');
});

test('the picture on the desk stands up only for the eye it is drawn for', () => {
  assert.match(byId.lying.textContent, /paper seems to stand upright/);
  assert.match(byId.size.textContent, /10\.7 cm tall and 8\.0 cm wide\. On the desk it is 37\.2 cm long/);
  set('eye', 40);
  assert.match(byId.lying.textContent, /lying flat/);
  click(byId.stand);
  assert.equal(byId.eye.value, '25');
  set('round', 2);
  assert.match(byId.lying.textContent, /a little off/);
  set('drawn', 18);
  assert.match(byId.lying.textContent, /stand upright/);
  assert.equal(byId.eye.value, '18');
  assert.equal(byId.round.value, '0');
  byId.cut.checked = true;
  byId.cut.dispatch('change');
  assert.match(byId.lying.textContent, /the picture seems/);
});
