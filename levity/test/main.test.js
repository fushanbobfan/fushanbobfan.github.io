// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that accept any drawing call, and animation
// frames driven by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeSpring, continuum, collapseFormula } from '../src/spring.js';
import { pathCoils } from '../src/draw.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    ...attrs,
    textContent: '',
    disabled: false,
    dataset: attrs.dataset || {},
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    dispatch(type) {
      for (const fn of listeners[type] || []) fn({ type, target: el });
    },
    click() {
      el.dispatch('click');
    },
    // Each stroke is recorded with its colour, dash and number of points.
    getContext() {
      const strokes = [];
      el.strokes = strokes;
      let points = 0;
      let dash = [];
      return new Proxy({ canvas: el }, {
        get: (target, key) => {
          if (key in target) return target[key];
          if (key === 'beginPath') return () => { points = 0; };
          if (key === 'moveTo' || key === 'lineTo') return () => { points++; };
          if (key === 'setLineDash') return (d) => { dash = d; };
          if (key === 'stroke') return () => strokes.push({ style: target.strokeStyle, points, dashed: dash.length > 0 });
          return () => {};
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
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|dd)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const attrs = `${m[2]} ${m[4]}`;
  const get = (name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  const el = element({ tag: m[1], id: m[3] });
  if (m[1] === 'input') Object.assign(el, { value: get('value'), min: get('min'), max: get('max') });
  if (m[1] === 'canvas') Object.assign(el, { width: Number(get('width')), height: Number(get('height')) });
  if (m[1] === 'button') el.disabled = /\bdisabled\b/.test(attrs);
  if (m[1] === 'select') {
    const block = html.slice(m.index, html.indexOf('</select>', m.index));
    const selected = block.match(/<option value="([^"]*)" selected>/) || block.match(/<option value="([^"]*)"/);
    el.value = selected[1];
  }
  byId[m[3]] = el;
}
const presets = [...html.matchAll(/<button type="button"((?: data-\w+="[-\d.]+")+)>([^<]+)</g)].map((m) =>
  element({ label: m[2], dataset: Object.fromEntries([...m[1].matchAll(/data-(\w+)="([-\d.]+)"/g)].map((d) => [d[1], d[2]])) }),
);

let frameCallback = null;
globalThis.document = {
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => (sel === '[data-mass]' ? presets : []),
  documentElement: {},
};
globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {} }) };
// Each colour reads back as its own variable name, so strokes can be told apart.
globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => name });
globalThis.requestAnimationFrame = (fn) => {
  frameCallback = fn;
};

let clock = 0;
function frames(n, ms = 16) {
  for (let i = 0; i < n; i++) {
    clock += ms;
    frameCallback(clock);
  }
}
const text = (id) => byId[id].textContent;
const preset = (label) => presets.find((p) => p.label === label).click();
const letGoAgo = () => Number(text('story').match(/^Let go ([\d.]+) s ago/)[1]);

await import('../src/main.js');

test('the page starts with the spring hanging and only Let go and Hang it up again available', () => {
  assert.match(text('story'), /^Hanging from the hand/);
  assert.equal(byId.drop.disabled, false);
  assert.equal(byId.run.disabled, true);
  assert.equal(text('r-length'), '1.04 m');
  assert.equal(text('r-collapse'), `0.258 s, ${collapseFormula(0)}`);
  assert.equal(text('weight-value'), 'none');
  frames(30);
  assert.match(text('story'), /^Hanging/, 'nothing moves before the hand lets go');
});

test('playback follows the clock at the chosen speed, including slow frames', () => {
  byId.speed.value = '0.1';
  byId.drop.click();
  assert.equal(byId.drop.disabled, true);
  assert.equal(byId.run.disabled, false);
  frames(1);
  frames(60, 1000 / 60);
  // One second of wall time at a tenth of real speed, to within one step.
  assert.ok(Math.abs(letGoAgo() - 0.1) < 0.002, text('story'));
  // Four frames 200 ms apart lose none of their time.
  frames(4, 200);
  assert.ok(Math.abs(letGoAgo() - 0.18) < 0.002, text('story'));
});

test('a gap longer than half a second pauses the drop instead of jumping ahead', () => {
  const before = letGoAgo();
  frames(1, 5000);
  assert.equal(letGoAgo(), before);
  frames(1, 100);
  assert.ok(letGoAgo() > before);
});

test('Pause holds the drop and Resume carries on', () => {
  byId.run.click();
  assert.equal(byId.run.textContent, 'Resume');
  const t = letGoAgo();
  frames(30);
  assert.equal(letGoAgo(), t);
  byId.run.click();
  assert.equal(byId.run.textContent, 'Pause');
});

test('the run reports the measured collapse, then lands and switches off Pause', () => {
  byId.speed.value = '1';
  frames(60);
  assert.match(text('r-sim'), /^0\.2[56]\d s in the simulation of 80 coils$/);
  assert.match(text('story'), /^The spring hit the floor/);
  assert.equal(byId.run.disabled, true);
  // The paths chart: coils 0, 4, ..., 76 in grey, the bottom coil 79 in
  // orange, each through every sample, and the dashed lump edge.
  const strokes = byId.paths.strokes;
  const traces = strokes.filter((st) => st.points > 20 && !st.dashed);
  const grey = traces.filter((st) => st.style === '--coil');
  const orange = traces.filter((st) => st.style === '--trail');
  assert.equal(grey.length, 20);
  assert.equal(orange.length, 1);
  assert.ok(new Set(traces.map((st) => st.points)).size === 1, 'every trace has every sample');
  assert.deepEqual(pathCoils(80, 4), [...Array.from({ length: 20 }, (_, i) => 4 * i), 79]);
  const edge = strokes.filter((st) => st.dashed && st.style === '--accent');
  assert.equal(edge.length, 1);
  assert.equal(edge[0].points, 161);
});

test('a preset sets every slider and hangs the spring up again', () => {
  preset('A tennis ball on the bottom');
  assert.equal(byId.weight.value, '57');
  assert.equal(byId.mass.value, '200');
  assert.equal(text('weight-value'), '57 g');
  assert.match(text('story'), /^Hanging from the hand.*57 g weight/);
  assert.equal(byId.drop.disabled, false);
  const c = continuum(makeSpring({ weight: 0.057 }));
  assert.equal(text('r-collapse'), `${c.collapse.toFixed(3)} s, ${collapseFormula(0.057)}`);
  assert.match(text('r-kick'), /^5\.64 m\/s, \(M \+ w\) g/);
  byId.drop.click();
  frames(1);
  frames(120, 1000 / 60);
  assert.match(text('story'), /^The weight hit the floor/);
});

test('moving a slider hangs the spring up again with the new numbers', () => {
  byId.stiffness.value = '3';
  byId.stiffness.dispatch('input');
  assert.match(text('story'), /^Hanging/);
  assert.equal(text('stiffness-value'), '3 N/m');
  const c = continuum(makeSpring({ stiffness: 3, weight: 0.057 }));
  assert.equal(text('r-collapse').slice(0, 7), `${c.collapse.toFixed(3)} s`);
  assert.equal(byId.run.disabled, true);
});
