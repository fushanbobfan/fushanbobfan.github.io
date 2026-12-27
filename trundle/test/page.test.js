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
  const rest = `${m[1]} ${m[3]}`;
  byId[m[2]] = element({ value: (rest.match(/\bvalue="([^"]*)"/) || [])[1], checked: /\bchecked\b/.test(rest) });
}
byId.bumps.value = '4';
byId.laps.value = '1';
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let frame = null;
globalThis.requestAnimationFrame = (fn) => { frame = fn; return 1; };
globalThis.cancelAnimationFrame = () => { frame = null; };
let still = false;
globalThis.matchMedia = (query) => ({ matches: still && query.includes('reduced-motion'), addEventListener() {} });

const onWindow = {};
globalThis.addEventListener = (type, fn) => { onWindow[type] = fn; };
globalThis.location = { hash: '', href: 'page' };
globalThis.history = { replaceState: (_, __, hash) => { location.hash = hash; } };
let copied = 0;
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async () => { copied += 1; } } } });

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

const set = (id, value) => {
  byId[id].value = value;
  byId[id].dispatch('input');
};
const pressed = () => byId.wheels.children.filter((b) => b.attributes['aria-pressed'] === 'true').length;

test('a road puts its wheel on the cart and lets go of the button', () => {
  pick('square');
  assert.equal(pressed(), 1);
  set('shape', 'waves');
  set('bumps', '1');
  assert.equal(pressed(), 0);
  assert.match(byId.note.textContent, /ellipse/);
  assert.equal(byId.note.textContent, byId['road-note'].textContent);
  const before = byId['road-picture'].innerHTML;
  set('steep', '35');
  assert.notEqual(byId['road-picture'].innerHTML, before);
  assert.equal(byId['steep-value'].textContent, '35% of its length');
});

test('drawing on the bench changes the wheel, and spokes can be set one by one', () => {
  const touch = (type, x, y, pointerId = 1) => byId.bench.dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId, button: 0 });
  // Straight below the axle, at one and a half times the round wheel's radius.
  touch('down', 180, 330);
  assert.equal(byId.spoke.value, '1');
  assert.equal(byId.length.value, '1.5');
  touch('move', 330, 180, 2);
  assert.equal(byId.spoke.value, '1');
  touch('move', 330, 180);
  assert.equal(byId.spoke.value, '7');
  touch('up', 330, 180);
  touch('move', 180, 30);
  assert.equal(byId.spoke.value, '7');
  set('spoke', '4');
  assert.equal(byId.length.value, '1.5');
  set('length', '0.5');
  assert.match(byId.note.textContent, /Your own wheel/);
  assert.match(byId['own-pass'].textContent, /gets caught/);
});

test('changing a wheel on the bench keeps the cart at its place in the turn', () => {
  click('fit');
  // Some forty turns along.
  byId.scene.dispatch('pointerdown', { clientX: 25000, pointerId: 1, button: 0 });
  byId.scene.dispatch('pointermove', { clientX: 0, pointerId: 1 });
  byId.scene.dispatch('pointerup', { clientX: 0, pointerId: 1 });
  const before = place();
  set('spoke', '4');
  set('length', '0.9');
  assert.ok(Math.abs(place() - before) < 1e-6);
});

test('a drawn wheel already on the bench is left alone', () => {
  set('spoke', '1');
  set('length', '1.7');
  for (let k = 2; k <= 24; k += 1) {
    set('spoke', String(k));
    set('length', '0.35');
  }
  click('copy');
  click('copy');
  assert.equal(byId.length.value, '0.35');
  set('spoke', '1');
  assert.equal(byId.length.value, '1.7');
});

test('the bench can start from the wheel on the cart', () => {
  pick('round');
  click('copy');
  for (const k of ['1', '9', '24']) {
    set('spoke', k);
    assert.equal(byId.length.value, '1');
  }
  assert.match(byId['own-pass'].textContent, /without getting caught/);
});

const share = async () => {
  click('share');
  await new Promise((done) => setImmediate(done));
  return location.hash;
};

test('the partner follows the wheel, the choice of turns and the hand', () => {
  pick('focus');
  assert.match(byId.pair.textContent, /every turn of the left one, now at 0\.33 times its speed, now at 3\.00 times\. It is the same shape/);
  set('laps', '2');
  assert.match(byId.pair.textContent, /every two turns/);
  assert.doesNotMatch(byId.pair.textContent, /same shape/);
  set('laps', '1');
  pick('triangle');
  assert.match(byId.pair.textContent, /would jam/);
  set('turn', '100');
  assert.equal(byId.turn.value, '100');
  frame = null;
  click('mill');
  assert.equal(byId.roll.textContent, 'Stop');
  frame(500000);
  frame(500100);
  assert.ok(Number(byId.turn.value) > 0 && Number(byId.turn.value) < 5);
  click('mill');
  assert.equal(byId.mill.textContent, 'Turn');
});

test('the partner waits until a drag on the bench is over', () => {
  const touch = (type, x, y) => byId.bench.dispatch(`pointer${type}`, { clientX: x, clientY: y, pointerId: 1, button: 0 });
  pick('round');
  click('copy');
  const before = byId.pair.textContent;
  touch('down', 180, 340);
  touch('move', 230, 330);
  assert.equal(byId.pair.textContent, before);
  touch('up', 230, 330);
  assert.notEqual(byId.pair.textContent, before);
});

test('every way of making a wheel comes back from its address', async () => {
  const ways = [() => pick('clover'), () => { pick('oval'); ground('flat'); }, () => set('steep', '33'), () => set('length', '1.33'),
    () => { pick('square'); set('laps', '3'); }];
  for (const way of ways) {
    ground('fitted');
    set('laps', '1');
    way();
    const address = await share();
    assert.equal(byId.taken.textContent, 'Link copied.');
    const words = ['ride', 'pace', 'note', 'pair'].map((id) => byId[id].textContent);
    pick('hexagon');
    ground('fitted');
    set('laps', '2');
    assert.equal(byId.taken.textContent, '');
    location.hash = address;
    onWindow.hashchange();
    assert.deepEqual(['ride', 'pace', 'note', 'pair'].map((id) => byId[id].textContent), words, address);
    assert.equal(await share(), address);
  }
  assert.ok(copied > 5);
});

// Last, because these leave more copies of the page listening.
test('a page can open on a drawn wheel', async () => {
  // A query makes this a fresh copy of the page script.
  location.hash = `#spokes=${Array.from({ length: 24 }, (_, k) => 80 + k).join('.')}`;
  byId.spoke.value = '1';
  await import('../src/main.js?drawn');
  assert.match(byId.note.textContent, /Your own wheel/);
  assert.equal(byId.length.value, '0.8');
});

test('with reduced motion the cart waits to be sent off', async () => {
  still = true;
  frame = null;
  await import('../src/main.js?still');
  assert.equal(frame, null);
  assert.equal(byId.roll.textContent, 'Roll');
});
