// Runs the page script against a small stand-in for the DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toPacket } from '../src/draw.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '',
    children: [],
    ...attrs,
    setAttribute() {},
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, ...event })),
    append: (...kids) => el.children.push(...kids),
    replaceChildren: (...kids) => { el.children = kids; },
    setPointerCapture() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 600 }),
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<\w+\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  byId[m[2]] = element({ value: (`${m[1]} ${m[3]}`.match(/\bvalue="([^"]*)"/) || [])[1] });
}
byId.arms.value = '6';
byId.scraps.checked = true;
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let frame = null;
globalThis.requestAnimationFrame = (fn) => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
let still = false;
globalThis.matchMedia = () => ({ matches: still });
const onWindow = {};
globalThis.addEventListener = (type, fn) => { onWindow[type] = fn; };
globalThis.location = { hash: '' };
globalThis.history = { replaceState: (_, __, hash) => { location.hash = hash; } };

await import('../src/main.js');
const scrap = () => byId['scrap-sentence'].textContent;
const sheet = () => byId['sheet-sentence'].textContent;
const click = (id) => byId[id].dispatch('click');
const set = (id, value) => {
  byId[id].value = value;
  byId[id].dispatch('input');
};
const touch = (type, [x, y], pointerId = 1) => {
  const at = toPacket({ x, y }, Number(byId.arms.value));
  byId.packet.dispatch(`pointer${type}`, { clientX: at.x, clientY: at.y, pointerId, button: 0 });
};
const drag = (...points) => {
  touch('down', points[0]);
  points.slice(1).forEach((p) => touch('move', p));
  touch('up', points.at(-1));
};
const notch = [[400, -30], [500, 90], [600, -30]];
const BLANK = 'The sheet opens in one piece, with no holes.';
const NOTCHED = 'The sheet opens in one piece, with six holes.';

test('the page opens on the snow star', () => {
  assert.equal(byId.design.value, 'star');
  assert.match(sheet(), /one piece, with 25 holes/);
});

test('a drag cuts, and undo takes it back', () => {
  click('fresh');
  drag(...notch);
  assert.match(scrap(), /one fold.*six scraps/);
  assert.equal(sheet(), NOTCHED);
  assert.equal(byId.design.value, '');
  click('undo');
  assert.equal(sheet(), BLANK);
});

test('a second finger neither bends a cut nor ends it', () => {
  click('fresh');
  touch('down', notch[0]);
  touch('move', notch[1]);
  touch('down', [900, 250], 2);
  touch('move', [800, 100], 2);
  touch('up', [800, 100], 2);
  assert.equal(sheet(), BLANK);
  touch('move', notch[2]);
  touch('up', notch[2]);
  assert.equal(sheet(), NOTCHED);
});

test('a sheet changed in the middle of a drag drops the drag', () => {
  for (const change of [() => click('fresh'), () => set('arms', '8')]) {
    set('arms', '6');
    click('fresh');
    touch('down', notch[0]);
    touch('move', notch[1]);
    change();
    touch('move', notch[2]);
    touch('up', notch[2]);
    assert.equal(sheet(), BLANK);
  }
  set('arms', '6');
});

test('a slip of the mouse and a line beside the paper leave no trace', () => {
  click('fresh');
  drag(...notch);
  drag([500, 20], [502, 20]);
  drag([300, -300], [600, -300]);
  assert.match(scrap(), /cut nothing off/);
  assert.equal(sheet(), NOTCHED);
  click('undo');
  assert.equal(sheet(), BLANK);
});

test('undo brings back cuts that a design or a new sheet replaced', () => {
  for (const replace of [() => set('design', 'lace'), () => click('fresh')]) {
    click('fresh');
    drag(...notch);
    replace();
    assert.notEqual(sheet(), NOTCHED);
    click('undo');
    assert.equal(sheet(), NOTCHED);
  }
});

test('cuts keep to their fold when the number of arms changes and changes back', () => {
  click('fresh');
  drag([-31, -16], [62, 7], [1043, 60]);
  const before = sheet();
  set('arms', '4');
  assert.doesNotMatch(sheet(), /falls/);
  set('arms', '6');
  assert.equal(sheet(), before);
  // A notch in the left fold follows that fold to its new angle.
  click('fresh');
  drag([330, 230], [450, 180], [500, 330]);
  assert.equal(sheet(), NOTCHED);
  set('arms', '4');
  assert.equal(sheet(), 'The sheet opens in one piece, with four holes.');
  set('arms', '6');
});

test('the middle of the paper is no place to start', () => {
  click('fresh');
  drag([500, 130], [600, 130]);
  assert.match(scrap(), /cannot start in the middle/);
  assert.equal(sheet(), BLANK);
});

test('the packet unfolds from shut to flat, and a new cut lays it flat at once', () => {
  click('unfold');
  const seen = [];
  for (let time = 5000; frame; time += 400) {
    const step = frame;
    frame = null;
    step(time);
    seen.push(Number(byId.open.value));
  }
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), 100);
  assert.deepEqual(seen, [...seen].sort((a, b) => a - b));
  click('unfold');
  frame(0);
  click('fresh');
  drag(...notch);
  assert.equal(frame, null);
  assert.equal(byId.open.value, '100');
});

test('with reduced motion the button shuts and opens the packet without moving it', () => {
  still = true;
  click('unfold');
  assert.equal(frame, null);
  assert.equal(byId.open.value, '0');
  click('unfold');
  assert.equal(byId.open.value, '100');
  still = false;
});

test('an edited design, undone or cut further, comes back from its address', () => {
  for (const edit of [() => click('undo'), () => { set('spot', 'B'); click('snip'); }]) {
    set('design', 'hearts');
    edit();
    const [address, pattern, words] = [location.hash, byId.pattern.innerHTML, sheet()];
    assert.match(address, /&cuts=/);
    click('fresh');
    assert.notEqual(byId.pattern.innerHTML, pattern);
    location.hash = address;
    onWindow.hashchange();
    assert.equal(byId.pattern.innerHTML, pattern);
    assert.equal(sheet(), words);
  }
});

test('a copied link is no longer called copied once the sheet changes', async () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => {} } } });
  byId.share.dispatch('click');
  await new Promise((done) => setImmediate(done));
  assert.equal(byId.taken.textContent, 'Link copied.');
  set('paper', 'gold');
  assert.equal(byId.taken.textContent, '');
  assert.match(location.hash, /paper=gold/);
});
