// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that record the text drawn on them, and
// animation frames driven by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EIGEN_PAD, linear } from '../src/draw.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    ...attrs,
    textContent: '',
    disabled: false,
    checked: false,
    style: {},
    dataset: attrs.dataset || {},
    drawn: [],
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners[type] || []) fn({ type, target: el, ...event });
    },
    click() {
      el.dispatch('click');
    },
    // The canvas fills the same number of CSS pixels as it has drawing pixels.
    getBoundingClientRect() {
      return { left: 0, top: 0, width: el.width, height: el.height };
    },
    getContext() {
      return new Proxy({ canvas: el }, {
        get: (target, key) => {
          if (key === 'clearRect') return () => { el.drawn = []; };
          if (key === 'fillText') return (s) => { el.drawn.push(s); };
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
for (const m of html.matchAll(/<(input|canvas|button|output|p)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const attrs = `${m[2]} ${m[4]}`;
  const get = (name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  const el = element({ tag: m[1], id: m[3] });
  if (m[1] === 'input') Object.assign(el, { value: get('value'), min: get('min'), max: get('max'), step: get('step') });
  if (m[1] === 'canvas') Object.assign(el, { width: Number(get('width')), height: Number(get('height')) });
  byId[m[3]] = el;
}
const buttons = (attr) =>
  [...html.matchAll(new RegExp(`<button type="button" ((?:data-[\\w]+="[^"]*" ?)+)>([^<]+)<`, 'g'))]
    .filter((m) => m[1].includes(`data-${attr}=`))
    .map((m) => element({
      label: m[2],
      dataset: Object.fromEntries([...m[1].matchAll(/data-(\w+)="([^"]*)"/g)].map((d) => [d[1], d[2]])),
    }));
const speedJumps = buttons('speed');
const bikeJumps = buttons('trail');

const frames = new Map();
let nextFrame = 1;
let themeListener = null;
globalThis.document = {
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => ({ '[data-speed]': speedJumps, '[data-trail]': bikeJumps })[sel] || [],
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
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
  byId[id].dispatch('change');
};
const press = (list, label) => list.find((b) => b.label.startsWith(label)).click();
const lean = () => Number(byId.rear.drawn.find((s) => s.startsWith('lean')).match(/-?[\d.]+/)[0]);
const fallen = () => byId.rear.drawn.includes('fallen');

test('every element the script looks up by id is on the page', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 15);
  for (const id of ids) assert.ok(byId[id], id);
});

test('every slider starts inside its range and on a step, and every jump lands on one', () => {
  const onSlider = (id, value) => {
    const { min, max, step } = byId[id];
    const v = Number(value);
    const steps = (v - Number(min)) / Number(step);
    return v >= Number(min) && v <= Number(max) && Math.abs(steps - Math.round(steps)) < 1e-9;
  };
  for (const id of ['speed', 'push', 'trail', 'gyro']) assert.ok(onSlider(id, byId[id].value), id);
  for (const b of speedJumps) assert.ok(onSlider('speed', b.dataset.speed), b.label);
  for (const b of bikeJumps) assert.ok(onSlider('trail', b.dataset.trail) && onSlider('gyro', b.dataset.gyro), b.label);
});

test('the page opens on the benchmark bike rolling at 5 m/s, which rights itself', () => {
  assert.equal(text('speed-value'), '5.0 m/s (18.0 km/h)');
  assert.match(text('story'), /rights itself/);
  assert.equal(text('band'), 'This bike rights itself after a push between 4.3 and 6.0 m/s.');
  play(20);
  assert.ok(!fallen());
  assert.ok(Math.abs(lean()) < 0.1, `lean ${lean()}`);
  assert.equal(byId.pause.textContent, 'Pause');
});

test('pausing freezes the bike, and a theme change still redraws it', () => {
  press(speedJumps, 'Self-stable');
  play(0.5);
  byId.pause.click();
  const before = lean();
  play(1);
  assert.equal(lean(), before);
  assert.equal(byId.pause.textContent, 'Play');
  byId.rear.drawn = [];
  themeListener();
  assert.equal(lean(), before);
  byId.pause.click();
  play(0.5);
  assert.notEqual(lean(), before);
});

test('at walking pace the bike falls, and Play is disabled until it is pushed again', () => {
  press(speedJumps, 'Walking');
  play(5);
  assert.ok(fallen());
  assert.equal(byId.pause.disabled, true);
  byId.go.click();
  assert.equal(byId.pause.disabled, false);
  assert.ok(!fallen());
});

test('the simulation keeps time at any refresh rate', () => {
  // At 4 m/s the weave grows steadily, so the lean after two seconds pins
  // down how much time passed.
  const leanAfter = (hz) => {
    press(speedJumps, 'Wobbly');
    play(2, hz);
    return lean();
  };
  const at60 = leanAfter(60);
  // The first frame of a ride only starts the clock, so rates differ by up
  // to one frame (17 ms at 60 Hz, under half a degree of lean here); dropping
  // the leftover of each frame used to lose a tenth to a quarter of the time,
  // several degrees.
  assert.ok(Math.abs(leanAfter(144) - at60) < 1, 'same lean at 144 Hz');
  assert.ok(Math.abs(leanAfter(50) - at60) < 1, 'same lean at 50 Hz');
});

test('locking the handlebars makes every speed fall', () => {
  press(speedJumps, 'Self-stable');
  byId.locked.checked = true;
  byId.locked.dispatch('change');
  assert.match(text('story'), /handlebars locked/);
  assert.match(text('band'), /locked this bike rights itself at no speed/);
  play(3);
  assert.ok(fallen());
  byId.locked.checked = false;
  byId.locked.dispatch('change');
  assert.match(text('band'), /between 4\.3 and 6\.0/);
});

test('changing the bike moves the band and restarts the ride', () => {
  press(bikeJumps, 'Wheels without');
  assert.equal(text('gyro-value'), '0%');
  assert.match(text('band'), /at no speed/);
  assert.match(text('story'), /settles at no speed/);
  press(bikeJumps, 'No trail');
  assert.equal(text('trail-value'), '0 mm');
  assert.match(text('band'), /between 2\.93 and 3\.13 m\/s/, 'a narrow band keeps two decimals');
  set('trail', 150);
  assert.match(text('band'), /between 4\.9 and 7\.9 m\/s/);
  press(bikeJumps, 'The benchmark');
  assert.match(text('band'), /between 4\.3 and 6\.0 m\/s/);
});

test('clicking the eigenvalue chart picks the speed under the pointer', () => {
  const toPixel = linear(0, 10, EIGEN_PAD.l, byId.eigen.width - EIGEN_PAD.r);
  byId.eigen.dispatch('click', { clientX: toPixel(7.3) });
  assert.equal(byId.speed.value, '7.3');
  assert.match(text('story'), /^At 7\.3 m\/s/);
  byId.eigen.dispatch('click', { clientX: byId.eigen.width + 50 });
  assert.equal(byId.speed.value, '10');
});

test('a stable bike knocked past the small-angle limits says the push was too hard', () => {
  set('trail', -5);
  set('gyro', 200);
  set('speed', 2);
  byId.go.click();
  assert.match(text('story'), /rights itself/);
  play(3);
  assert.ok(fallen());
  assert.match(text('story'), /This push was too hard/);
  press(bikeJumps, 'The benchmark');
});
