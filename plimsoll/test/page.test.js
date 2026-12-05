// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that accept any drawing call, and animation
// frames driven by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HULLS } from '../src/hulls.js';
import { makeSection, curveFeatures, listAngle, gmFromList } from '../src/hydrostatics.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    ...attrs,
    textContent: '',
    style: {},
    dataset: attrs.dataset || {},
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
      return new Proxy({ canvas: el }, {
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
function runFor(limit, step = 100) {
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

test('every element the script looks up by id is on the page', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 18);
  for (const id of ids) assert.ok(byId[id], id);
  assert.deepEqual(byId.hull.options, Object.keys(HULLS));
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('every slider starts inside its range and on a step, and so does every preset and hull', () => {
  const onSlider = (id, v) => {
    const { min, max, step } = byId[id];
    assert.ok(v >= Number(min) && v <= Number(max), `${id} ${v}`);
    const steps = (v - Number(min)) / Number(step);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${id} ${v}`);
  };
  for (const id of ['draft', 'kg', 'heel']) onSlider(id, Number(byId[id].value));
  for (const p of Object.values(PRESETS)) {
    onSlider('draft', p.draft);
    onSlider('kg', p.kg);
    onSlider('heel', p.heel);
  }
  for (const h of Object.values(HULLS)) {
    onSlider('draft', h.draft);
    onSlider('kg', h.kg);
  }
});

test('the page opens on the cargo ship heeled 20 degrees, righting itself', () => {
  assert.equal(byId.hull.value, 'cargo');
  assert.equal(text('heel-value'), 'heeled 20° to the left');
  assert.equal(text('r-gm'), '1.15 m');
  assert.equal(text('r-gz'), '0.43 m');
  assert.match(text('story'), /turns the ship back upright/);
});

test('heeled to the right, the lever still reads as righting', () => {
  set('heel', -20);
  assert.equal(text('heel-value'), 'heeled 20° to the right');
  assert.equal(text('r-gz'), '0.43 m');
  assert.match(text('story'), /moved to the right/);
  assert.match(text('story'), /turns the ship back upright/);
});

test('changing the hull loads its draft and height of G', () => {
  set('hull', 'catamaran', 'change');
  assert.equal(byId.draft.value, '2');
  assert.equal(byId.kg.value, '4');
  assert.equal(text('r-gm'), '4.29 m');
});

test('the presets do what their labels say once let go', () => {
  preset('stiff');
  byId.release.click();
  assert.equal(byId.release.textContent, 'Stop');
  assert.equal(byId.story['attr:aria-live'], 'off');
  runFor(600000);
  assert.equal(frames.size, 0);
  assert.equal(byId.release.textContent, 'Let go');
  assert.equal(byId.story['attr:aria-live'], 'polite');
  assert.match(text('story'), /came to rest upright/);

  preset('loll');
  const { loll } = curveFeatures(makeSection(HULLS.barge.outline, 3, 4.6));
  byId.release.click();
  runFor(600000);
  assert.match(text('story'), /angle of loll/);
  assert.ok(Math.abs(Number(byId.heel.value) - loll) <= 0.5);

  preset('capsize');
  byId.release.click();
  runFor(600000);
  assert.match(text('story'), /upside down/);
});

test('Stop halts the roll where it is and a slider move does too', () => {
  preset('tender');
  byId.release.click();
  runFor(1000);
  byId.release.click();
  assert.equal(frames.size, 0);
  const heel = byId.heel.value;
  runFor(1000);
  assert.equal(byId.heel.value, heel);
  byId.release.click();
  runFor(500);
  set('kg', 4);
  assert.equal(frames.size, 0);
  assert.equal(byId.release.textContent, 'Let go');
});

test('a long gap between frames does not jump the roll ahead', () => {
  preset('stiff');
  byId.release.click();
  runFor(100, 100);
  const before = Number(byId.heel.value);
  clock += 60000;
  runFor(100, 100);
  const after = Number(byId.heel.value);
  // At 2x speed the ship moves at most 0.2 s of roll in one frame.
  assert.ok(Math.abs(after - before) < 3, `${before} -> ${after}`);
  byId.release.click();
});

test('dragging across the ship heels it, left to push the left side down', () => {
  preset('stiff');
  const scene = byId.scene;
  scene.dispatch('pointerdown', { clientX: 300 });
  scene.dispatch('pointermove', { clientX: 250 });
  scene.dispatch('pointerup');
  assert.equal(byId.heel.value, '35');
  scene.dispatch('pointermove', { clientX: 0 });
  assert.equal(byId.heel.value, '35');
});

test('clicking the curve picks a heel on the same side', () => {
  set('heel', -10);
  const curve = byId.curve;
  // The plot runs from x = 58 to width - 18 for 0 to 180 degrees.
  const x = 58 + (90 / 180) * (curve.width - 76);
  curve.dispatch('pointerdown', { clientX: x });
  curve.dispatch('pointerup');
  assert.equal(byId.heel.value, '-90');
  assert.equal(text('heel-value'), 'heeled 90° to the right');
});

test('a drag on the curve that passes upright keeps the side it began on', () => {
  set('heel', -20);
  const curve = byId.curve;
  const at = (deg) => 58 + (deg / 180) * (curve.width - 76);
  curve.dispatch('pointerdown', { clientX: at(20) });
  curve.dispatch('pointermove', { clientX: at(0) });
  curve.dispatch('pointermove', { clientX: at(20) });
  curve.dispatch('pointerup');
  assert.equal(byId.heel.value, '-20');
});

test('a ship floating deep with its weight low reads B above G', () => {
  set('hull', 'barge', 'change');
  set('draft', 5);
  set('kg', 1);
  set('heel', 0);
  assert.match(text('story'), /B is straight above the centre of gravity G/);
});

test('the rules table follows G and the button sets G to the highest that passes', () => {
  set('hull', 'cargo', 'change');
  set('kg', 3);
  const rows = () => [...byId['rules-body'].innerHTML.matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => m[1]);
  assert.equal(rows().length, 6);
  assert.ok(rows().every((r) => r.includes('passes')));
  assert.match(text('limit'), /4\.35 m above the keel\. G is now 1\.35 m below it, so the ship passes/);
  set('kg', 4.6);
  assert.ok(rows().some((r) => r.includes('fails')));
  assert.match(text('limit'), /G is now 0\.25 m above it, so the ship fails/);
  byId['to-limit'].click();
  assert.equal(byId.kg.value, '4.35');
  assert.ok(rows().every((r) => r.includes('passes')));
  // The catamaran passes with G anywhere up to its deck.
  set('hull', 'catamaran', 'change');
  assert.match(text('limit'), /6\.00 m, at the deck itself/);
});

test('the inclining experiment lists the ship to the side G moved and reads GM back', () => {
  preset('inclining');
  assert.equal(byId.tcg.value, '0.1');
  assert.equal(text('tcg-value'), '0.10 m to the right');
  const s = makeSection(HULLS.cargo.outline, 3, 3.5, 0.1);
  const list = listAngle(s);
  assert.equal(text('r-list'), `${Math.abs(list).toFixed(1)}° to the right`);
  assert.match(text('r-gmread'), new RegExp(`^${gmFromList(0.1, list).toFixed(2)} m \\(from the hull: 1\\.15 m\\)$`));
  assert.match(text('story'), /heel the ship to the right/);
  byId.release.click();
  runFor(600000);
  assert.match(text('story'), /came to rest listing .* to the right/);
  assert.ok(Math.abs(Number(byId.heel.value) - list) <= 0.25, `${byId.heel.value} vs ${list}`);
  // Other loadings put G back on the centreline.
  preset('stiff');
  assert.equal(byId.tcg.value, '0');
  assert.equal(text('r-list'), 'none: G is on the centreline');
});

test('with G off the centreline the readouts give the lever on the side the ship leans to', () => {
  set('hull', 'cargo', 'change');
  set('kg', 3.5);
  set('tcg', 0.3);
  set('heel', 10);
  const left = Number(text('r-gz').replace(' m', '').replace('−', '-'));
  set('heel', -10);
  const right = Number(text('r-gz').replace(' m', '').replace('−', '-'));
  // G to the right lengthens the lever when heeled left and shortens it when heeled right.
  assert.ok(Math.abs(left - right - 2 * 0.3 * Math.cos(10 * Math.PI / 180)) < 0.011, `${left} ${right}`);
  set('tcg', 0);
});

test('clicking the curve while upright keeps the side the curve shows', () => {
  preset('inclining');
  const curve = byId.curve;
  curve.dispatch('pointerdown', { clientX: 58 + (10 / 180) * (curve.width - 76) });
  curve.dispatch('pointerup');
  assert.equal(byId.heel.value, '-10');
  preset('stiff');
});
