// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that record the text drawn on them, and
// animation frames driven by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    ...attrs,
    textContent: '',
    style: {},
    dataset: attrs.dataset || {},
    drawn: [],
    arcs: [],
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners[type] || []) fn({ type, target: el, ...event });
    },
    click() {
      el.dispatch('click');
    },
    getContext() {
      return new Proxy({ canvas: el }, {
        get: (target, key) => {
          if (key === 'clearRect') return () => { el.drawn = []; el.arcs = []; };
          if (key === 'fillText') return (s) => { el.drawn.push(s); };
          if (key === 'arc') return (x, y) => { el.arcs.push([x, y]); };
          return key in target ? target[key] : () => {};
        },
        set: (target, key, value) => {
          target[key] = value;
          return true;
        },
      });
    },
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<(input|canvas|button|output|p|select)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const attrs = `${m[2]} ${m[4]}`;
  const get = (name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  const el = element({ tag: m[1], id: m[3] });
  if (m[1] === 'input') Object.assign(el, { value: get('value'), min: get('min'), max: get('max'), step: get('step') });
  if (m[1] === 'canvas') Object.assign(el, { width: Number(get('width')), height: Number(get('height')) });
  byId[m[3]] = el;
}
// The replay menu starts on its selected option.
const selected = html.match(/<option value="([^"]+)" selected>/);
byId.slow.value = selected[1];
const pitches = [...html.matchAll(/<button type="button" ((?:data-[\w]+="[^"]*" ?)+)>([^<]+)</g)].map((m) => element({
  label: m[2],
  dataset: Object.fromEntries([...m[1].matchAll(/data-(\w+)="([^"]*)"/g)].map((d) => [d[1], d[2]])),
}));

const frames = new Map();
let nextFrame = 1;
let themeListener = null;
globalThis.document = {
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => ({ '[data-mph]': pitches })[sel] || [],
  documentElement: {},
};
globalThis.window = {
  matchMedia: () => ({ matches: false, addEventListener: (type, fn) => { themeListener = fn; } }),
};
globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => name });
globalThis.requestAnimationFrame = (fn) => {
  frames.set(nextFrame, fn);
  return nextFrame++;
};

let clock = 0;
// Run `seconds` of animation frames at `hz` frames per second.
function play(seconds, hz = 60) {
  const n = Math.round(seconds * hz);
  for (let i = 0; i < n; i++) {
    clock += 1000 / hz;
    const pending = [...frames.values()];
    frames.clear();
    for (const fn of pending) fn(clock);
  }
}

await import('../src/main.js');

const text = (id) => byId[id].textContent;
const press = (label) => pitches.find((b) => b.label.startsWith(label)).click();
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const arrived = () => byId.catcher.drawn.some((s) => s.startsWith('moved'));
// The last dot drawn on the side view is the ball.
const ball = () => byId.side.arcs.at(-1);
const replay = (value) => {
  byId.slow.value = String(value);
  byId.slow.dispatch('change');
};

test('every element the script looks up by id is on the page', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 13);
  for (const id of ids) assert.ok(byId[id], id);
});

test('every slider starts inside its range and on a step, and every pitch lands on one', () => {
  const onSlider = (id, value) => {
    const { min, max, step } = byId[id];
    const v = Number(value);
    const steps = (v - Number(min)) / Number(step);
    return v >= Number(min) && v <= Number(max) && Math.abs(steps - Math.round(steps)) < 1e-9;
  };
  const keys = ['mph', 'rpm', 'clock', 'efficiency'];
  for (const id of keys) assert.ok(onSlider(id, byId[id].value), id);
  assert.equal(pitches.length, 6);
  for (const b of pitches) for (const id of keys) assert.ok(onSlider(id, b.dataset[id]), `${b.label} ${id}`);
});

test('the page opens on a four-seam fastball replayed at a tenth of the speed', () => {
  assert.equal(text('mph-value'), '95 mph (153 km/h)');
  assert.equal(text('rpm-value'), '2300 rpm (38.3 turns a second)');
  assert.equal(text('clock-value'), '12:00, straight up: backspin');
  assert.equal(text('efficiency-value'), '90%');
  assert.match(text('story'), /crosses 46 cm \(18 in\) higher than the same throw without spin/);
  assert.match(text('late'), /60% of the gap opens/);
  // The flight lasts 0.40 s, so at a tenth of the speed it takes 4 s.
  play(3);
  assert.ok(!arrived());
  play(1.5);
  assert.ok(arrived());
  assert.ok(byId.gap.drawn.includes('18 cm (7.2 in)'));
});

test('the finished pitch holds for 1.5 s, then is thrown again', () => {
  replay(1);
  press('Four-seam');
  let frames = 0;
  while (!arrived() && frames < 120) {
    play(1 / 60);
    frames++;
  }
  assert.ok(arrived() && frames < 40, `arrived after ${frames} frames`);
  play(1.4);
  assert.ok(arrived(), 'still holding 1.4 s after arriving');
  play(0.15);
  assert.ok(!arrived(), 'thrown again once 1.5 s have passed');
  replay(10);
});

test('the replay keeps time at any refresh rate', () => {
  replay(4);
  // At a quarter of the speed the 0.40 s flight takes 1.58 s of wall clock.
  for (const hz of [50, 60, 144]) {
    press('Four-seam');
    play(1.5, hz);
    assert.ok(!arrived(), `${hz} Hz: not yet`);
    play(0.15, hz);
    assert.ok(arrived(), `${hz} Hz: arrived`);
  }
  replay(10);
});

test('pausing freezes the replay where it is, and a theme change redraws it there', () => {
  press('Four-seam');
  play(1);
  byId.pause.click();
  assert.equal(byId.pause.textContent, 'Play');
  const held = ball();
  play(5);
  assert.ok(!arrived(), 'no time passes while paused');
  assert.deepEqual(ball(), held);
  byId.catcher.drawn = [];
  byId.side.arcs = [];
  themeListener();
  assert.ok(byId.catcher.drawn.includes('release'), 'redrawn');
  assert.deepEqual(ball(), held, 'redrawn in the same place');
  byId.pause.click();
  assert.equal(byId.pause.textContent, 'Pause');
  play(0.2);
  assert.ok(ball()[0] > held[0], 'resumes from where it stopped, not from the release');
  play(3);
  assert.ok(arrived());
});

test('a pitch button sets every slider and throws it from the start', () => {
  for (const b of pitches) {
    b.click();
    for (const key of ['mph', 'rpm', 'clock', 'efficiency']) assert.equal(byId[key].value, b.dataset[key], `${b.label} ${key}`);
    assert.equal(text('rpm-value').split(' ')[0], b.dataset.rpm, b.label);
  }
  press('Curveball');
  assert.equal(byId.clock.value, '6');
  assert.equal(text('clock-value'), '6:00, straight down: topspin');
  assert.equal(text('mph-value'), '79 mph (127 km/h)');
  assert.match(text('story'), /lower/);
  assert.ok(!arrived());
  press('Slider');
  assert.equal(text('efficiency-value'), '35%');
  assert.match(text('story'), /further to the catcher's left/);
});

test('a pitch button also restarts a paused replay', () => {
  byId.pause.click();
  assert.equal(byId.pause.textContent, 'Play');
  press('Changeup');
  assert.equal(byId.pause.textContent, 'Pause');
  play(5);
  assert.ok(arrived());
});

test('moving a slider throws the new pitch from the start', () => {
  press('Four-seam');
  play(5);
  assert.ok(arrived());
  set('rpm', 1000);
  assert.ok(!arrived());
  assert.match(text('rpm-value'), /^1000 rpm/);
  assert.match(text('story'), /higher than the same throw without spin/);
});

test('with no spin the two balls fly together', () => {
  press('No spin');
  assert.match(text('story'), /With no spin, only gravity and drag act on it/);
  assert.equal(text('late'), '');
  assert.ok(byId.gap.drawn.includes('the two balls fly together: the spin opens no gap'));
  play(5);
  assert.ok(!arrived(), 'no gap to label at the plate');
});

test('a pitch that dives into the dirt says so and draws no late gap', () => {
  set('mph', 55);
  set('rpm', 3500);
  set('clock', 6);
  set('efficiency', 100);
  assert.match(text('story'), /dives into the ground/);
  assert.equal(text('late'), '');
  assert.ok(byId.gap.drawn.includes('the ball lands short of the plate'));
  assert.ok(!byId.gap.drawn.some((s) => s.includes('the swing')));
});
