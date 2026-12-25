// Runs the page script against a small stand-in for the DOM, with timers run by
// hand and an audio context that only writes down what it is asked to play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '',
    children: [],
    attributes: {},
    setAttribute: (name, value) => { el.attributes[name] = value; },
    ...attrs,
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, target: el, ...event })),
    click: () => el.dispatch('click'),
    append: (...kids) => el.children.push(...kids),
    replaceChildren: (...kids) => { el.children = kids; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 240, height: 240 }),
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|tbody)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const get = (name) => (`${m[2]} ${m[4]}`.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  byId[m[3]] = element({ value: get('value') });
}
byId.part.value = 'chord';

const played = [];
let released = 0;
const gains = [];
let timers = [];
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
globalThis.setTimeout = (fn, _, ...args) => timers.push(() => fn(...args));
globalThis.clearTimeout = () => { timers = []; };
globalThis.AudioContext = class {
  currentTime = 0;
  resume() {}
  createPeriodicWave() {}
  param() {
    return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime: (v) => { if (v === 0) released++; } };
  }
  createGain() {
    const node = { gain: this.param(), connect: (to) => to };
    gains.push(node.gain);
    return node;
  }
  createOscillator() {
    const osc = { frequency: this.param(), setPeriodicWave() {}, connect: (to) => to, stop() {}, start: () => played.push(osc.frequency.value) };
    return osc;
  }
};

await import('../src/main.js');
const text = (id) => byId[id].textContent;
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const heard = (act) => {
  played.length = 0;
  act();
  return played.map((f) => f / played[0]);
};
const close = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

test('every element the script looks up is on the page', () => {
  for (const [, id] of mainSource.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(byId[id], id);
});

test('the page opens on equal temperament with the full stack', () => {
  assert.equal(text('stack-value'), '12');
  assert.match(text('chord-sentence'), /^C major: .* 13\.7 cents wide\.$/);
  assert.equal(byId.chords.children.length, 12);
  assert.equal(byId.tuning.children.length, 6);
});

test('pure chords sound in whole-number ratios, tuned ones as the tuning has them', () => {
  assert.ok(close(heard(() => byId.pure.click()), [1, 5 / 4, 3 / 2]));
  assert.ok(close(heard(() => byId.tuned.click()), [1, 2 ** (4 / 12), 2 ** (7 / 12)]));
  set('tuning', 'meantone');
  assert.ok(close(heard(() => byId.tuned.click()).slice(0, 2), [1, 5 / 4]));
  byId.part.value = 'fifth';
  assert.ok(close(heard(() => byId.pure.click()), [1, 3 / 2]));
});

test('clicking the wheel picks and plays what is there', () => {
  // The page shows the drawing at half size here.
  const heardChord = heard(() => byId.wheel.dispatch('click', { clientX: 120, clientY: 120 + 137 / 2 }));
  assert.equal(heardChord.length, 3);
  assert.equal(byId.root.value, '6');
  assert.match(text('chord-sentence'), /^F♯ major/);
  assert.equal(heard(() => byId.wheel.dispatch('click', { clientX: 122, clientY: 20 })).length, 2);
  assert.equal(byId.part.value, 'fifth');
  assert.equal(heard(() => byId.wheel.dispatch('click', { clientX: 120, clientY: 120 })).length, 0);
});

test('the stack climbs a fifth at a time and ends on both Cs; the slider breaks it off', () => {
  byId.climb.click();
  assert.equal(text('stack-value'), '0');
  assert.equal(byId['stack-sentence'].attributes['aria-live'], 'off');
  for (let i = 1; i <= 11; i++) assert.equal(heard(() => timers.splice(0).forEach((fn) => fn())).length, 1);
  assert.equal(text('stack-value'), '11');
  const both = heard(() => timers.splice(0).forEach((fn) => fn()));
  assert.ok(close(both, [1, 3 ** 12 / 2 ** 19]));
  assert.equal(text('stack-value'), '12');
  assert.equal(byId['stack-sentence'].attributes['aria-live'], 'polite');
  byId.climb.click();
  set('stack', 5);
  assert.equal(timers.length, 0);
  assert.match(text('stack-sentence'), /^5 fifths land on B/);
});

test('the button for both Cs plays them and fills the dial', () => {
  set('stack', 5);
  assert.ok(close(heard(() => byId.both.click()), [1, 3 ** 12 / 2 ** 19]));
  assert.equal(text('stack-value'), '12');
});

test('a new sound and Stop each fade out what was ringing', () => {
  byId.part.value = 'chord';
  byId.stop.click();
  released = 0;
  byId.pure.click();
  assert.equal(released, 0);
  byId.tuned.click();
  assert.equal(released, 3);
  byId.stop.click();
  assert.equal(released, 6);
  byId.stop.click();
  assert.equal(released, 6);
});

test('three full notes together stay below clipping', () => {
  const notes = Array.from({ length: 10 }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b);
  assert.ok(3 * notes * gains[0].value < 1 && gains[0].value > 0.02);
});

test('the menus change the chord, the part played and the note about the tuning', () => {
  set('tuning', 'pythagorean');
  assert.match(text('tuning-note'), /wolf/);
  set('root', 1);
  assert.match(text('chord-sentence'), /^G major/);
  byId.part.value = 'third';
  assert.ok(close(heard(() => byId.pure.click()), [1, 5 / 4]));
  assert.ok(close(heard(() => byId.tuned.click()), [1, 81 / 64]));
});
