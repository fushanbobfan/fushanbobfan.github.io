// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that accept any drawing call, and animation
// frames driven by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filmColour } from '../src/colour.js';
import { FILMS } from '../src/films.js';
import { hex } from '../src/readout.js';
import { filmRect } from '../src/frame.js';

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
      for (const fn of listeners[type] || []) fn({ type, target: el, ...event });
    },
    click() {
      el.dispatch('click');
    },
    setPointerCapture() {},
    // The canvas fills the same number of CSS pixels as it has drawing pixels.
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
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|dd|div)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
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
const jumps = [...html.matchAll(/<button type="button" data-thickness="(\d+)">([^<]+)</g)].map((m) =>
  element({ label: m[2], dataset: { thickness: m[1] } }),
);

const frames = new Map();
let nextFrame = 1;
globalThis.document = {
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => (sel === '[data-thickness]' ? jumps : []),
  documentElement: {},
};
globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => name });
globalThis.requestAnimationFrame = (fn) => {
  frames.set(nextFrame, fn);
  return nextFrame++;
};
globalThis.cancelAnimationFrame = (id) => frames.delete(id);

// Run every pending frame once, at time `now` in milliseconds.
function runFrames(now) {
  const pending = [...frames.entries()];
  frames.clear();
  for (const [, fn] of pending) fn(now);
  return pending.length;
}

await import('../src/main.js');

const text = (id) => byId[id].textContent;
const set = (id, value, type = 'input') => {
  byId[id].value = String(value);
  byId[id].dispatch(type);
};
const jump = (label) => jumps.find((b) => b.label.startsWith(label)).click();
const frameEl = byId.frame;
const rect = filmRect(frameEl.width, frameEl.height);
const pointFilm = (s, x = rect.x + rect.w / 2) => frameEl.dispatch('pointermove', { clientX: x, clientY: rect.y + s * rect.h });

test('every element the script looks up by id is on the page', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 20);
  for (const id of ids) assert.ok(byId[id], id);
});

test('every slider starts inside its range and on a step', () => {
  for (const id of ['thickness', 'angle', 'index', 'tau']) {
    const { value, min, max, step } = byId[id];
    const v = Number(value);
    assert.ok(v >= Number(min) && v <= Number(max), id);
    const steps = (v - Number(min)) / Number(step);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, id);
  }
  // Every film's usual index is on the index slider.
  for (const f of Object.values(FILMS)) {
    const steps = (f.film - Number(byId.index.min)) / Number(byId.index.step);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9 && f.film <= Number(byId.index.max));
  }
  assert.deepEqual(byId.kind.options, Object.keys(FILMS));
});

test('the page opens on a purple 207 nm soap film', () => {
  assert.equal(text('r-thickness'), '207 nm');
  assert.equal(text('r-hex'), hex(filmColour(FILMS.soap, 0, 207).rgb));
  assert.match(text('story'), /cancel for green at 551 nm/);
});

test('each colour jump shows the colour its label names, for a soap film seen straight on', () => {
  const expect = {
    Black: (c) => Math.max(...c) < 0.06,
    First: (c) => Math.min(...c) > 0.85,
    Yellow: (c) => c[0] > 0.7 && c[1] > 0.4 && c[2] < 0.2,
    Purple: (c) => c[1] < c[0] && c[1] < c[2],
    Blue: (c) => c[2] > c[1] && c[1] > c[0],
    Green: (c) => c[1] > 3 * c[0] && c[1] > 3 * c[2],
    Washed: (c) => Math.max(...c) - Math.min(...c) < 0.1 && Math.min(...c) > 0.4,
  };
  assert.deepEqual(jumps.map((b) => b.label.split(/[ ,]/)[0]).sort(), Object.keys(expect).sort());
  for (const b of jumps) {
    set('angle', 50);
    set('kind', 'oil', 'change');
    b.click();
    assert.equal(byId.angle.value, '0', b.label);
    assert.equal(byId.kind.value, 'soap', b.label);
    assert.equal(byId.index.value, '1.33', b.label);
    const d = Number(b.dataset.thickness);
    assert.equal(text('r-thickness'), `${d} nm`);
    assert.equal(text('r-hex'), hex(filmColour(FILMS.soap, 0, d).rgb));
    const word = b.label.split(/[ ,]/)[0];
    assert.ok(expect[word](filmColour(FILMS.soap, 0, d).linear), b.label);
  }
});

test('choosing a film sets its usual index and the sentence follows', () => {
  set('kind', 'coating', 'change');
  assert.equal(byId.index.value, '1.38');
  set('thickness', 100);
  assert.match(text('story'), /turned over alike/);
  assert.match(text('story'), /partly cancel/);
  assert.equal(text('r-peak'), '4.3%');
  set('kind', 'oil', 'change');
  assert.equal(byId.index.value, '1.47');
  assert.equal(text('r-hex'), hex(filmColour(FILMS.oil, 0, 100).rgb));
  set('kind', 'soap', 'change');
});

test('the strip picks a thickness with the main button only', () => {
  const ladder = byId.ladder;
  set('thickness', 207);
  ladder.dispatch('pointerdown', { button: 2, clientX: 800, pointerId: 1 });
  assert.equal(byId.thickness.value, '207');
  ladder.dispatch('pointerdown', { button: 0, clientX: ladder.width / 2, pointerId: 1 });
  assert.equal(byId.thickness.value, '750');
  ladder.dispatch('pointermove', { buttons: 0, clientX: 100 });
  assert.equal(byId.thickness.value, '750');
});

test('pointing at the film reads its thickness there as a soap film, and beside it lets go', () => {
  set('kind', 'oil', 'change');
  pointFilm(1);
  assert.equal(byId.kind.value, 'soap');
  assert.equal(byId.index.value, '1.33');
  assert.equal(byId.thickness.value, '3000');
  assert.equal(text('r-foot'), '3000 nm');
  // A quarter of the way down the fresh film is half as thick as the foot.
  pointFilm(0.25);
  assert.equal(byId.thickness.value, '1500');
  // Beside the film the probe lets go: playing no longer moves the thickness.
  pointFilm(0.5, 1);
  assert.equal(byId.thickness.value, '1500');
  byId.play.click();
  runFrames(500);
  runFrames(800);
  assert.equal(byId.thickness.value, '1500');
  byId.play.click();
  byId.restart.click();
  frameEl.dispatch('pointerleave');
});

test('playing drains the film, the probe follows its height, and Pause holds the clock', () => {
  byId.restart.click();
  assert.equal(text('r-time'), '0.8 s');
  pointFilm(1);
  byId.play.click();
  assert.equal(text('play'), 'Pause');
  runFrames(1000);
  runFrames(1100); // 0.1 s at the normal pace: the age grows by e^0.04
  assert.equal(text('r-time'), `${((30 / 36) * Math.exp(0.04)).toFixed(1)} s`);
  const foot = Number(byId.thickness.value);
  assert.equal(foot, Math.round(3000 / Math.exp(0.02)));
  // A gap of over half a second, as from a hidden tab, does not move the film.
  runFrames(3000);
  assert.equal(Number(byId.thickness.value), foot);
  byId.play.click();
  assert.equal(text('play'), 'Play');
  assert.equal(frames.size, 0);
  runFrames(4000);
  assert.equal(Number(byId.thickness.value), foot);
  frameEl.dispatch('pointerleave');
});

test('quick pause and resume leave one animation loop', () => {
  for (let i = 0; i < 4; i++) {
    byId.play.click();
    byId.play.click();
  }
  byId.play.click();
  assert.equal(frames.size, 1);
  assert.equal(runFrames(5000), 1);
  assert.equal(frames.size, 1);
  byId.play.click();
});

test('a run ends three quarters black and plays again from the start', () => {
  byId.restart.click();
  byId.play.click();
  let now = 10000;
  for (let i = 0; i < 2000 && byId.play.textContent === 'Pause'; i++) runFrames((now += 400));
  assert.equal(text('play'), 'Play again');
  assert.equal(text('r-black'), '75% of the way');
  assert.match(text('drain-story'), /Three quarters/);
  byId.play.click();
  assert.equal(text('r-time'), '0.8 s');
  byId.play.click();
});

test('a new rate keeps the film at the same stage', () => {
  byId.restart.click();
  byId.play.click();
  runFrames(20000);
  runFrames(20400);
  runFrames(20800);
  byId.play.click();
  const foot = text('r-foot');
  set('tau', 90);
  assert.equal(text('tau-value'), '1 min 30 s');
  assert.equal(text('r-foot'), foot);
  assert.notEqual(text('r-time'), '');
  set('tau', 30);
});
