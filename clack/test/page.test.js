// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that accept any drawing call, and animation
// frames driven by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout, toCanvas } from '../src/draw.js';
import { makeCradle } from '../src/physics.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const classes = new Set();
  const el = {
    ...attrs,
    textContent: '',
    innerHTML: '',
    style: {},
    dataset: attrs.dataset || {},
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), has: (c) => classes.has(c) },
    setAttribute(name, value) {
      el[`attr:${name}`] = value;
    },
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners[type] || []) fn({ type, target: el, button: 0, pointerId: 1, ...event });
    },
    click() {
      el.dispatch('click');
    },
    setPointerCapture() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: el.width, height: el.height };
    },
    getContext() {
      return new Proxy({ canvas: el, createRadialGradient: () => ({ addColorStop() {} }) }, {
        get: (target, key) => (key in target ? target[key] : () => {}),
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
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|dd|tbody|span)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const attrs = `${m[2]} ${m[4]}`;
  const get = (name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  const el = element({ tag: m[1], id: m[3] });
  if (m[1] === 'input') Object.assign(el, { value: get('value'), min: get('min'), max: get('max'), step: get('step') });
  if (m[1] === 'canvas') Object.assign(el, { width: Number(get('width')), height: Number(get('height')) });
  if (m[1] === 'select') {
    const block = html.slice(m.index, html.indexOf('</select>', m.index));
    const selected = block.match(/<option value="([^"]*)" selected>/) || block.match(/<option value="([^"]*)"/);
    el.value = selected[1];
    el.options = [...block.matchAll(/<option value="([^"]*)"/g)].map((o) => o[1]);
  }
  byId[m[3]] = el;
}
const presets = [...html.matchAll(/<button type="button" data-preset="(\w+)">([^<]+)</g)].map((m) =>
  element({ label: m[2], dataset: { preset: m[1] } }),
);

const frames = new Map();
let nextFrame = 1;
let clock = 0;
globalThis.document = {
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => (sel === '[data-preset]' ? presets : []),
  documentElement: {},
};
globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => name });
globalThis.performance = { now: () => clock };
globalThis.requestAnimationFrame = (fn) => {
  frames.set(nextFrame, fn);
  return nextFrame++;
};
globalThis.cancelAnimationFrame = (id) => frames.delete(id);

// Run pending frames every `step` ms until none are left or `limit` ms pass.
function runFor(limit, step = 20) {
  const end = clock + limit;
  while (frames.size && clock < end) {
    clock += step;
    const pending = [...frames.values()];
    frames.clear();
    for (const fn of pending) fn(clock);
  }
}

const { PRESETS } = await import('../src/main.js');

const text = (id) => byId[id].textContent;
const set = (id, value, type = 'input') => {
  byId[id].value = String(value);
  byId[id].dispatch(type);
};
const preset = (key) => presets.find((b) => b.dataset.preset === key).click();

test('every element the script looks up by id is on the page, and every preset has a button', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 18);
  for (const id of ids) assert.ok(byId[id], id);
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('sliders start inside their range and on a step, and so do the presets', () => {
  const onSlider = (id, v) => {
    const { min, max, step } = byId[id];
    assert.ok(v >= Number(min) && v <= Number(max), `${id} ${v}`);
    const steps = (v - Number(min)) / Number(step);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${id} ${v}`);
  };
  for (const id of ['bounce', 'gap', 'angle']) onSlider(id, Number(byId[id].value));
  for (const p of Object.values(PRESETS)) {
    onSlider('bounce', p.bounce);
    onSlider('gap', p.gap);
    assert.ok(byId.mode.options.includes(p.mode));
  }
});

test('the page opens swinging one ball and reports the first impact', () => {
  assert.equal(text('pause'), 'Pause');
  assert.match(text('story'), /^1 ball on the left lifted to 30°/);
  assert.equal(text('why-k'), '1');
  assert.match(byId['why-rows'].innerHTML, /<tr class="works"><td>1<\/td>/);
  runFor(1000);
  assert.match(text('story'), /^1 ball came in at 0\.\d\d m\/s\. The push crossed the row in \d+ µs/);
  assert.match(text('r-speed'), /m\/s$/);
  assert.ok(Number(text('r-impacts')) >= 1);
  assert.equal(text('bounce-value'), '1 (perfectly elastic)');
  assert.equal(text('gap-value'), 'touching');
});

test('each preset sets the cradle up as its label says', () => {
  preset('textbook');
  assert.equal(byId.mode.value, 'ideal');
  assert.equal(text('why-k'), '2');
  runFor(800);
  assert.match(text('story'), /exactly 2 left at the same speed/);

  preset('spaced');
  assert.equal(text('gap-value'), '1.0 mm');
  runFor(800);
  assert.match(text('story'), /separate knocks/);

  preset('soft');
  assert.equal(text('bounce-value'), '0.90');
  runFor(800);
  assert.match(text('story'), /lost to the squeeze/);

  preset('sides');
  assert.match(text('story'), /1 ball on the left and 1 ball on the right/);
  runFor(800);
  assert.match(text('story'), /^2 balls came in/);
});

test('more balls lifted than fit are cut back to leave one hanging', () => {
  set('count', '3', 'change');
  preset('three');
  assert.match(text('story'), /^2 balls on the left/);
  preset('sides');
  assert.match(text('story'), /^1 ball on the left and 1 ball on the right/);
  set('count', '5', 'change');
});

test('pause stops the clock and resume starts it again', () => {
  preset('one');
  runFor(200);
  byId.pause.click();
  assert.equal(text('pause'), 'Resume');
  const t = text('r-time');
  runFor(500);
  assert.equal(text('r-time'), t);
  byId.pause.click();
  assert.equal(text('pause'), 'Pause');
  runFor(500);
  assert.notEqual(text('r-time'), t);
});

test('long frame gaps are skipped rather than caught up', () => {
  preset('one');
  runFor(20);
  clock += 60000;
  runFor(20);
  assert.ok(Number.parseFloat(text('r-time')) < 0.2, text('r-time'));
});

test('dragging the second ball to the left lifts two balls and letting go swings them', () => {
  preset('one');
  byId.pause.click();
  const canvas = byId.cradle;
  const c = makeCradle();
  const view = layout(c, canvas.width, canvas.height);
  const ball = toCanvas(view, c.pivots[1], -c.length);
  canvas.dispatch('pointerdown', { clientX: ball.x, clientY: ball.y });
  assert.ok(canvas.classList.has('held'));
  const target = toCanvas(view, c.pivots[1] - c.length * Math.sin(20 * Math.PI / 180), 0);
  canvas.dispatch('pointermove', { clientX: target.x, clientY: ball.y });
  assert.equal(byId.angle.value, '20');
  assert.equal(text('why-k'), '2');
  assert.equal(text('story'), '');
  canvas.dispatch('pointerup', {});
  assert.ok(!canvas.classList.has('held'));
  assert.equal(text('pause'), 'Pause');
  assert.match(text('story'), /^2 balls on the left lifted to 20°\. Watch what comes out/);
  runFor(800);
  assert.match(text('story'), /^2 balls came in/);
});

test('pulling an end ball into the row does nothing', () => {
  preset('one');
  const canvas = byId.cradle;
  const c = makeCradle();
  const view = layout(c, canvas.width, canvas.height);
  byId.pause.click();
  set('angle', 30);
  const ball = toCanvas(view, c.pivots[0] - c.length * Math.sin(30 * Math.PI / 180), -c.length * Math.cos(30 * Math.PI / 180));
  canvas.dispatch('pointerdown', { clientX: ball.x, clientY: ball.y });
  const inward = toCanvas(view, c.pivots[0] + 0.05, 0);
  canvas.dispatch('pointermove', { clientX: inward.x, clientY: ball.y });
  assert.equal(text('why-k'), '1');
  assert.equal(byId.angle.value, '30');
  canvas.dispatch('pointerup', {});
});

test('a click away from every ball is not a grab', () => {
  const canvas = byId.cradle;
  canvas.dispatch('pointerdown', { clientX: 2, clientY: 2 });
  assert.ok(!canvas.classList.has('held'));
});

test('the page keeps running with the history chart and shows energy drained by soft balls', () => {
  preset('one');
  runFor(2000);
  const drawn = byId.history.getContext('2d');
  assert.ok(drawn);
  assert.match(text('r-energy'), /%$/);
  preset('soft');
  runFor(3000);
  assert.ok(Number.parseFloat(text('r-energy')) < 90, text('r-energy'));
});

test('the striker presets swap the first ball and flag the equal-ball table', () => {
  preset('heavy');
  assert.equal(byId.striker.value, 'carbide');
  assert.match(text('why-note'), /The table is for equal balls/);
  runFor(800);
  assert.match(text('story'), /^1 ball came in/);
  preset('light');
  assert.equal(byId.striker.value, 'aluminium');
  runFor(800);
  assert.match(text('story'), /bounced back at \d+% of its speed: a lighter ball/);
  preset('one');
  assert.equal(byId.striker.value, 'steel');
  assert.equal(text('why-note'), '');
  set('striker', 'carbide', 'change');
  assert.match(text('why-note'), /equal balls/);
  set('striker', 'steel', 'change');
});
