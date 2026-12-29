// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INKS, PICTURES } from '../src/shapes.js';
import { DENSE, PAPER, SHEET } from '../src/draw.js';
import { smear } from '../src/optics.js';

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
  // What was filled since the last look, and the pictures put on the canvas.
  el.filled = [];
  el.put = [];
  let points = [];
  const ctx = {
    canvas: el,
    createImageData: blank,
    // The sheet the view is given holds a mark of its own in every pixel.
    getImageData: (_x, _y, width, height) => ({ ...blank(width, height), data: new Uint8ClampedArray(width * height * 4).map((_, i) => (i >> 2) % 251) }),
    putImageData: (image) => el.put.push(image.data.slice()),
    beginPath: () => { points = []; },
    moveTo: (x, y) => points.push([x, y]),
    lineTo: (x, y) => points.push([x, y]),
    fill: () => { el.fills += 1; el.filled.push({ points, colour: ctx.fillStyle }); },
  };
  el.getContext = () => new Proxy(ctx, { get: (own, name) => own[name] ?? (() => {}) });
  return el;
}

const byId = {};
const canvases = [];
const links = [];
for (const m of html.matchAll(/<(\w+)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const rest = `${m[2]} ${m[4]}`;
  const value = (rest.match(/\bvalue="([^"]*)"/) || [])[1];
  byId[m[3]] = element({ value, ...(m[3] === 'pad' ? { width: 420, height: 560 } : {}) });
}
globalThis.document = { getElementById: (id) => byId[id], createElement: (tag) => { const el = element({ click: () => links.push(el) });  if (tag === 'canvas') canvases.push(el); return el; } };
let frames = [];
globalThis.requestAnimationFrame = (fn) => frames.push(fn);
const classes = new Set();
document.documentElement = { classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) } };
const onWindow = {};
globalThis.addEventListener = (type, fn) => { onWindow[type] = fn; };
let printed = 0;
globalThis.print = () => { printed += 1; };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

const timers = new Map();
let made = 0;
globalThis.setTimeout = (fn) => { timers.set(made += 1, fn); return made; };
globalThis.clearTimeout = (id) => timers.delete(id);
const rest = () => { const run = [...timers.values()]; timers.clear(); run.forEach((fn) => fn()); };

await import('../src/main.js');
const next = () => { const run = frames; frames = []; run.forEach((fn) => fn()); };
next();
// The floor's two canvases are made first, as its script runs before the page's.
const [lying, , paper, small] = canvases;
const set = (id, value) => { byId[id].value = String(value); byId[id].dispatch('input'); next(); };
const click = (el) => { el.dispatch('click'); next(); };
const touch = (id, type, x, y, pointerId = 1) => { byId[id].dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 }); next(); };
const padFills = () => { byId.pad.fills = 0; byId.up.dispatch('input'); next(); return byId.pad.fills; };

test('the page opens on the cat from the right place', () => {
  assert.match(byId.where.textContent, /right place/);
  assert.equal(byId['wide-value'].textContent, '6.6 cm across');
  assert.equal(byId.pictures.children.length, Object.keys(PICTURES).length);
  assert.equal(byId.pictures.children[0].attributes['aria-pressed'], 'true');
  assert.equal(byId.undo.attributes['aria-disabled'], 'true');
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
  assert.equal(byId.undo.attributes['aria-disabled'], 'false');
  click(byId.undo);
  assert.equal(padFills(), 0);
  assert.equal(byId.undo.attributes['aria-disabled'], 'true');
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
  assert.match(byId.lying.textContent, /but stretched: the whole sheet would be 17\.1 cm tall instead of 10\.7 cm/);
  set('round', 40);
  assert.equal(byId['round-value'].textContent, '40° to the right');
  assert.match(byId.lying.textContent, /lying flat/);
  click(byId.stand);
  assert.equal(byId.eye.value, '25');
  set('round', 2);
  assert.match(byId.lying.textContent, /a little off/);
  set('drawn', 18);
  assert.match(byId.lying.textContent, /stand upright/);
  assert.equal(byId.eye.value, '18');
  assert.equal(byId.round.value, '0');
  lying.filled = [];
  byId.cut.checked = true;
  byId.cut.dispatch('change');
  assert.match(byId.lying.textContent, /the picture seems/);
  next();
  assert.equal(lying.filled.filter(({ colour }) => colour === PAPER).length, 0);
  byId.cut.checked = false;
  byId.cut.dispatch('change');
  next();
  assert.equal(lying.filled.filter(({ colour }) => colour === PAPER).length, 1);
});

test('the paper is bent again when the drawing or the mirror changes', () => {
  click(byId.pictures.children[2]);
  for (const wide of [3, 6]) {
    paper.filled = [];
    set('wide', wide);
    const [x, y] = paper.filled[0].points[0];
    const [u, v] = PICTURES.grid.shapes[0].points[0];
    const spot = smear(u + PICTURES.grid.shapes[0].width / 2, v, wide / 2);
    assert.ok(Math.abs(x - (spot.x - SHEET.left) * DENSE) < 1e-6 && Math.abs(y - (SHEET.far - spot.y) * DENSE) < 1e-6);
  }
  paper.filled = [];
  click(byId.pictures.children[0]);
  assert.equal(paper.filled[0].colour, PICTURES.cat.shapes[0].colour);
});

test('the view changes with the place, and is done carefully after a rest', () => {
  small.put = [];
  set('turn', 0);
  set('turn', 30);
  assert.notDeepEqual(small.put[0], small.put[1]);
  byId.view.put = [];
  rest();
  assert.equal(byId.view.put.length, 1);
  click(byId.place);
});

test('a stroke has the colour of the pen and every point the browser held back', () => {
  click(byId.pictures.children[4]);
  click(byId.inks.children[1]);
  rest();
  touch('pad', 'down', 100, 100);
  byId.pad.dispatch('pointermove', { pointerId: 1, getCoalescedEvents: () => [[150, 100], [150, 150], [100, 150]].map(([clientX, clientY]) => ({ clientX, clientY })) });
  next();
  assert.equal(timers.size, 0, 'no careful look while drawing');
  byId.pad.filled = [];
  touch('pad', 'up', 100, 150);
  assert.equal(timers.size, 2);
  assert.equal(byId.pad.filled.length, 4 + 3);
  assert.ok(byId.pad.filled.every(({ colour }) => colour === INKS.red));
});

test('undo and a new picture end the stroke under way', () => {
  for (const stop of [byId.undo, byId.pictures.children[4]]) {
    touch('pad', 'down', 100, 100);
    click(stop);
    touch('pad', 'move', 200, 200);
    assert.equal(padFills(), stop === byId.undo ? 7 : 0);
    touch('pad', 'up', 200, 200);
    touch('pad', 'down', 100, 100);
    assert.equal(byId.undo.attributes['aria-disabled'], 'false');
    click(byId.undo);
  }
});

test('a touch that turns into scrolling leaves the viewer alone', () => {
  touch('view', 'down', 20, 15);
  touch('view', 'move', 20, 20);
  assert.notEqual(byId.high.value, '40');
  touch('view', 'cancel', 20, 20);
  assert.equal(byId.high.value, '40');
  assert.match(byId.where.textContent, /right place/);
});

test('a button prints one drawing and nothing else', () => {
  set('wide', 6);
  click(byId['print-mirror']);
  assert.equal(printed, 1);
  assert.ok(classes.has('drawing'));
  assert.match(byId.page.innerHTML, /r="3".*stands here, 6\.0 cm/);
  onWindow.afterprint();
  assert.ok(!classes.has('drawing'));
  set('drawn', 45);
  assert.match(byId.fits.textContent, /as it is\. Look at it from 45\.0 cm up and 50\.0 cm/);
  set('drawn', 25);
  assert.match(byId.fits.textContent, /69%.*17\.2 cm up and 34\.4 cm/);
  click(byId['print-lying']);
  assert.match(byId.page.innerHTML, /Z"\/><path fill="none"/);
  byId.cut.checked = true;
  click(byId['print-lying']);
  assert.doesNotMatch(byId.page.innerHTML, /Z"\/><path fill="none"/);
  byId.cut.checked = false;
  assert.match(byId.page.innerHTML, /17\.2 cm up and 34\.4 cm/);
});

test('a drawing can be saved', async () => {
  click(byId['save-lying']);
  assert.equal(links[0].download, 'askance-lying.svg');
  const text = await (await fetch(links[0].href)).text();
  assert.match(text, /^<svg xmlns.*<\/svg>$/);
});
