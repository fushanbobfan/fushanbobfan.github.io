// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that accept any drawing call, and animation
// frames run by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRID } from '../src/shapes.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const classes = new Set();
  const el = {
    ...attrs,
    textContent: '',
    style: {},
    dataset: attrs.dataset || {},
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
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
      el.ctx ||= new Proxy({ canvas: el, puts: 0 }, {
        get: (target, key) => {
          if (key in target) return target[key];
          if (key === 'createImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
          if (key === 'putImageData') return (img) => { target.puts++; target.last = img; };
          return () => {};
        },
        set: (target, key, value) => {
          target[key] = value;
          return true;
        },
      });
      return el.ctx;
    },
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|dd|span)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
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
globalThis.document = {
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => (sel === '[data-preset]' ? presets : []),
  documentElement: {},
};
globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.requestAnimationFrame = (fn) => {
  frames.set(nextFrame, fn);
  return nextFrame++;
};

function flush() {
  const pending = [...frames.values()];
  frames.clear();
  for (const fn of pending) fn(0);
}

const { PRESETS } = await import('../src/main.js');
const { sliderFromHeight } = await import('../src/readout.js');

const text = (id) => byId[id].textContent;
const set = (id, value, type = 'input') => {
  byId[id].value = String(value);
  byId[id].dispatch(type);
  flush();
};
const preset = (key) => {
  presets.find((b) => b.dataset.preset === key).click();
  flush();
};

test('every element the script looks up by id is on the page, and every preset has a button', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 18);
  for (const id of ids) assert.ok(byId[id], id);
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('presets land on slider steps and name shapes the menu offers', () => {
  const onSlider = (id, v) => {
    const { min, max, step } = byId[id];
    assert.ok(v >= Number(min) && v <= Number(max), `${id} ${v}`);
    const steps = (v - Number(min)) / Number(step);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${id} ${v}`);
  };
  for (const p of Object.values(PRESETS)) {
    onSlider('width', p.width);
    onSlider('height', sliderFromHeight(p.height));
    onSlider('elevation', p.elevation);
    onSlider('eclipse', p.eclipse);
    assert.ok(byId.shape.options.includes(p.shape), p.shape);
  }
});

test('the page opens on a triangle just above the ground, a sharp copy in full sunlight', () => {
  assert.equal(byId.shape.value, 'triangle');
  assert.equal(text('height-value'), '20 cm');
  assert.equal(text('elevation-value'), '90°, straight overhead');
  assert.equal(text('eclipse-value'), 'none');
  assert.match(text('story'), /sharp copy of the gap/);
  assert.equal(text('r-peak'), '100% of open sunlight');
  assert.equal(text('r-sun'), '2 mm across');
  assert.ok(byId.ground.getContext('2d').puts >= 1);
});

test('the presets walk the spot from the gap\'s shape to the Sun\'s', () => {
  preset('metre');
  assert.match(text('story'), /soft edges/);
  preset('tree');
  assert.match(text('story'), /a picture of the Sun: round/);
  preset('evening');
  assert.match(text('story'), /an oval/);
  assert.match(text('r-sun'), / by /);
  preset('eclipse');
  assert.match(text('story'), /a crescent/);
  assert.equal(text('eclipse-value'), "60% of the Sun's width covered");
  preset('star');
  assert.equal(byId.shape.value, 'star');
  assert.equal(text('height-value'), '16 m');
});

test('slider changes redraw once per frame', () => {
  preset('near');
  const ground = byId.ground.getContext('2d');
  const before = ground.puts;
  byId.height.value = '80';
  byId.height.dispatch('input');
  byId.height.value = '90';
  byId.height.dispatch('input');
  assert.equal(ground.puts, before);
  flush();
  assert.equal(ground.puts, before + 1);
  assert.equal(text('height-value'), '3.6 m');
});

test('true brightness shades a high spot far dimmer than the scaled view', () => {
  preset('tree');
  const brightest = () => {
    const { data } = byId.ground.getContext('2d').last;
    let top = 0;
    for (let k = 0; k < data.length; k += 4) top = Math.max(top, data[k]);
    return top;
  };
  const scaled = brightest();
  set('brightness', 'true', 'change');
  assert.ok(brightest() < scaled - 60, `${brightest()} vs ${scaled}`);
  set('brightness', 'scaled', 'change');
});

test('painting on the gap opens a run of cells and switches to your own drawing', () => {
  set('width', 4);
  set('shape', 'square', 'change');
  byId.clear.click();
  flush();
  assert.equal(byId.shape.value, 'custom');
  assert.match(text('story'), /no sunlight gets through/);
  assert.equal(text('r-peak'), '–');
  const canvas = byId.gap;
  const cell = canvas.width / GRID;
  canvas.dispatch('pointerdown', { clientX: 5 * cell + 1, clientY: 20 * cell + 1 });
  canvas.dispatch('pointermove', { clientX: 14 * cell + 1, clientY: 20 * cell + 1 });
  canvas.dispatch('pointerup', {});
  canvas.dispatch('pointermove', { clientX: 30 * cell + 1, clientY: 30 * cell + 1 });
  flush();
  assert.match(text('story'), /^A gap 1\.0 cm by 1 mm,/);
  // Starting on an open cell erases instead.
  canvas.dispatch('pointerdown', { clientX: 5 * cell + 1, clientY: 20 * cell + 1 });
  canvas.dispatch('pointermove', { clientX: 9 * cell + 1, clientY: 20 * cell + 1 });
  canvas.dispatch('pointerup', {});
  flush();
  assert.match(text('story'), /^A gap 5 mm by 1 mm,/);
  byId.fill.click();
  flush();
  assert.match(text('story'), /^A gap 4\.0 cm by 4\.0 cm,/);
});

test('choosing a shape from the menu replaces the drawing', () => {
  set('shape', 'pair', 'change');
  assert.equal(byId.shape.value, 'pair');
  assert.doesNotMatch(text('story'), /4\.0 cm by 4\.0 cm/);
});

test('a moving slider draws quickly, then once more in full detail after it stops', async () => {
  const ground = byId.ground.getContext('2d');
  const before = ground.puts;
  byId.height.value = '100';
  byId.height.dispatch('input');
  flush();
  assert.equal(ground.puts, before + 1);
  assert.equal(frames.size, 0);
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.equal(frames.size, 1);
  flush();
  assert.equal(ground.puts, before + 2);
});

test('the ladder draws six panels and a click moves the gap to that rung\'s height', () => {
  preset('near');
  const strip = byId.ladder;
  strip.dispatch('click', { clientX: strip.width * (4.5 / 6), clientY: 40 });
  flush();
  assert.equal(text('height-value'), '16 m');
  assert.match(text('story'), /4\.1 times the gap/);
  assert.match(text('ladder-note'), /needs 31 m for the last panel/);
  strip.dispatch('click', { clientX: strip.width + 5, clientY: 40 });
  flush();
  assert.equal(text('height-value'), '16 m');
});

test('a rung above the slider\'s range stops at 20 m and is named in the note', () => {
  preset('slit');
  assert.match(text('ladder-note'), /^This gap needs 49 m for the last panel/);
  const strip = byId.ladder;
  strip.dispatch('click', { clientX: strip.width - 20, clientY: 40 });
  flush();
  assert.equal(text('height-value'), '20 m');
});

test('a closed gap empties the ladder', () => {
  byId.clear.click();
  flush();
  assert.equal(text('ladder-note'), '');
  byId.ladder.dispatch('click', { clientX: 10, clientY: 40 });
  flush();
  byId.fill.click();
  flush();
});

test('a height change reuses the rungs, and a click on a CSS-scaled strip finds the panel under it', () => {
  preset('near');
  const rungs = (() => byId.ladder.ctx.puts)();
  set('height', 60);
  assert.ok(byId.ladder.ctx.puts > rungs);
  const strip = byId.ladder;
  const real = strip.getBoundingClientRect;
  strip.getBoundingClientRect = () => ({ left: 0, top: 0, width: 480, height: 116 });
  // The sixth panel's left edge at half size.
  strip.dispatch('click', { clientX: (10 + 5 * 158 + 1) / 2, clientY: 40 });
  flush();
  assert.equal(text('height-value'), '20 m');
  strip.getBoundingClientRect = real;
});

test('the canopy floor follows the shared sliders and grows other leaves on request', () => {
  preset('near');
  assert.match(text('canopy-story'), /^At 20 cm .* the gaps' own shapes\. The floor shows \d+ patches/);
  preset('eclipse');
  assert.match(text('canopy-story'), /crescents/);
  const floorPuts = byId.floor.getContext('2d').puts;
  const before = text('canopy-story');
  byId.reseed.click();
  flush();
  assert.ok(byId.floor.getContext('2d').puts > floorPuts);
  assert.notEqual(text('canopy-story'), before);
  assert.match(text('canopy-story'), /on average the floor gets 0\.\d+%, the same at any height\.$/);
});

test('painting the single gap leaves the canopy floor as it was', () => {
  preset('tree');
  const ctx = byId.floor.getContext('2d');
  const before = ctx.last;
  const canvas = byId.gap;
  const cell = canvas.width / GRID;
  canvas.dispatch('pointerdown', { clientX: 2 * cell + 1, clientY: 2 * cell + 1 });
  canvas.dispatch('pointerup', {});
  flush();
  const after = ctx.last;
  assert.notEqual(after, before);
  let differ = 0;
  for (let k = 0; k < after.data.length; k++) if (after.data[k] !== before.data[k]) differ++;
  assert.equal(differ, 0);
});
