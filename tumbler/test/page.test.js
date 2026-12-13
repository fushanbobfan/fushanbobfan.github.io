// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that record drawing calls, and animation frames
// run by hand.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
    attributes: {},
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    setAttribute(name, value) {
      el.attributes[name] = String(value);
    },
    getAttribute(name) {
      return el.attributes[name];
    },
    addEventListener(type, fn) {
      (listeners[type] ||= []).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners[type] || []) fn({ type, target: el, button: 0, pointerId: 1, preventDefault() {}, ...event });
    },
    click() {
      el.dispatch('click');
    },
    setPointerCapture() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: el.width, height: el.height };
    },
    getContext() {
      el.ctx ||= new Proxy({ canvas: el, calls: {}, measureText: (t) => ({ width: 6 * String(t).length }) }, {
        get: (target, key) => {
          if (key in target) return target[key];
          return (...args) => {
            (target.calls[key] ||= []).push(args);
          };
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
};
globalThis.requestAnimationFrame = (fn) => {
  frames.set(nextFrame, fn);
  return nextFrame++;
};

function run(count = 1) {
  for (let k = 0; k < count; k++) {
    const pending = [...frames.values()];
    frames.clear();
    for (const fn of pending) fn(0);
  }
}

const { PRESETS } = await import('../src/main.js');
const { SHAPES, inside } = await import('../src/shapes.js');

const text = (id) => byId[id].textContent;
const set = (id, value, type = 'input') => {
  byId[id].value = String(value);
  byId[id].dispatch(type);
  run();
};
const preset = (key) => {
  presets.find((b) => b.dataset.preset === key).click();
  run();
};
const scene = byId.scene;

test('every element the script looks up by id is on the page, and every preset has a button', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 14, `${ids.size}`);
  for (const id of ids) assert.ok(byId[id], id);
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('presets name real shapes, land on slider steps and keep the weight inside', () => {
  for (const [key, p] of Object.entries(PRESETS)) {
    assert.ok(SHAPES[p.shape], key);
    assert.ok(byId.shape.options.includes(p.shape), key);
    assert.ok(byId.kind.options.includes(p.kind), key);
    assert.ok(Number.isInteger(p.share) && p.share >= 0 && p.share <= 90, key);
    assert.ok(Number.isInteger(p.tilt) && p.tilt >= -180 && p.tilt <= 180, key);
    assert.ok(inside(SHAPES[p.shape], p.ballast, 0.004), key);
  }
});

test('the page opens on a roly-poly egg with one way to rest', () => {
  run();
  assert.equal(text('share-value'), '60%');
  assert.equal(text('tilt-value'), '35° to the left');
  assert.match(text('rest-sentence'), /^Only one way to rest: .* stand upright\. .* roly-poly toy\.$/);
  assert.match(text('letgo-sentence'), /rolls clockwise, toward its rest upright/);
  assert.match(text('r-rests'), /^upright \(centre of mass \d\.\d cm up\)$/);
  assert.match(text('r-balance'), /^upside down/);
  assert.match(text('r-com'), /on the centre line/);
  assert.ok((scene.getContext('2d').calls.arc || []).length > 0, 'the scene is drawn');
  assert.ok((byId.plot.getContext('2d').calls.lineTo || []).length > 300, 'the curve is drawn');
});

test('a plain ellipse rests two ways and the page says why it cannot rest one', () => {
  preset('ellipse');
  assert.equal(byId.shape.value, 'ellipse');
  assert.equal(byId.share.value, '0');
  assert.match(text('rest-sentence'), /^Two ways to rest \(upright and upside down\)/);
  assert.match(text('rest-sentence'), /Domokos, Papadopulos and Ruina, 1994/);
  assert.match(text('r-balance'), /90° to the right .*; 90° to the left/);
});

test('moving the weight to the middle of a weighted toy brings the second rest back', () => {
  preset('rolypoly');
  assert.match(text('rest-sentence'), /^Only one way/);
  byId['centre-weight'].click();
  run();
  assert.match(text('rest-sentence'), /^(Two|Three) ways to rest/);
  assert.match(text('rest-sentence'), /at least two/);
});

test('letting it settle rolls it to the rest it was heading for', () => {
  preset('triangle');
  byId['to-rest'].click();
  run();
  assert.equal(byId.tilt.value, '60');
  assert.match(text('letgo-sentence'), /^Resting/);
  assert.match(text('status'), /Settled 60° to the left/);
});

test('a disc weighted at its centre stays wherever it is put', () => {
  set('shape', 'disc', 'change');
  byId['centre-weight'].click();
  run();
  assert.match(text('rest-sentence'), /balanced in every position/);
  assert.equal(text('r-rests'), 'anywhere');
  byId['to-rest'].click();
  assert.match(text('status'), /stays put/);
});

test('rolling to a balance point says it is on a knife edge', () => {
  preset('rolypoly');
  set('tilt', 180);
  assert.equal(text('tilt-value'), 'upside down');
  assert.match(text('letgo-sentence'), /knife edge/);
});

test('dragging the weight up in an egg gives it two rests', () => {
  preset('rolypoly');
  set('tilt', 0);
  // The weight is the one circle of its size in the latest frame.
  const arcs = scene.getContext('2d').calls.arc;
  const weight = arcs.findLast((a) => a[2] > 5 && a[2] < 20 && a[2] !== 8);
  scene.dispatch('pointerdown', { clientX: weight[0], clientY: weight[1] });
  scene.dispatch('pointermove', { clientX: weight[0], clientY: weight[1] - 120 });
  scene.dispatch('pointerup', {});
  run();
  assert.match(text('rest-sentence'), /^Two ways to rest/);
});

test('dragging the floor rolls the toy and arrow keys move the weight', () => {
  preset('rolypoly');
  set('tilt', 0);
  scene.dispatch('pointerdown', { clientX: 40, clientY: 40 });
  scene.dispatch('pointermove', { clientX: 130, clientY: 40 });
  scene.dispatch('pointerup', {});
  run();
  assert.ok(Number(byId.tilt.value) < -30, byId.tilt.value);
  set('share', 0);
  scene.dispatch('keydown', { key: 'ArrowLeft' });
  run();
  assert.equal(byId.share.value, '30');
});

test('clicking the plot rolls the toy to that angle', () => {
  const plot = byId.plot;
  plot.dispatch('pointerdown', { clientX: 56 + 0.75 * (plot.width - 72), clientY: 40 });
  run();
  assert.equal(byId.tilt.value, '90');
});

test('a status message goes away once the toy is moved by hand', () => {
  preset('rolypoly');
  byId['to-rest'].click();
  run();
  assert.match(text('status'), /Settled/);
  set('tilt', 90);
  assert.equal(text('status'), '');
  byId['centre-weight'].click();
  run();
  assert.match(text('status'), /middle/);
  scene.dispatch('keydown', { key: 'ArrowDown' });
  run();
  assert.equal(text('status'), '');
});

test('let go, the roly-poly toy rocks and comes to rest upright', () => {
  preset('rolypoly');
  assert.match(text('r-period'), /^0\.\d\d s per swing, upright$/);
  byId['let-go'].click();
  run(30);
  assert.match(text('motion-sentence'), /rocks to and fro about one rest/);
  assert.equal(text('letgo-sentence'), '', 'no talk of letting go while it rolls');
  assert.match(text('r-floor'), /^pushes up with at least 0\.\d\d × its weight; needs a friction coefficient of at least 0\.\d\d/);
  run(120);
  assert.match(text('r-swing'), /^0\.\d\d s$/);
  run(60 * 20);
  assert.match(text('status'), /Came to rest upright/);
  assert.equal(byId.tilt.value, '0');
  assert.equal(text('motion-sentence'), 'It has rocked itself still.');
});

test('pushed hard enough, the toy rolls right over its balance point', () => {
  preset('rolypoly');
  set('resist', 0);
  assert.equal(text('resist-value'), 'none');
  for (let i = 0; i < 6; i++) byId['push-right'].click();
  run(2);
  assert.match(text('motion-sentence'), /rolls right over and over/);
  byId.stop.click();
  run();
  assert.match(text('status'), /Held still/);
  assert.equal(text('motion-sentence'), '');
});

test('moving the toy by hand stops it rolling', () => {
  preset('ellipse');
  byId['let-go'].click();
  run(10);
  assert.notEqual(text('motion-sentence'), '');
  set('tilt', 20);
  assert.equal(text('motion-sentence'), '');
  assert.equal(text('r-swing'), 'let it go to time one');
});

test('balanced upside down, the rocking period is that of the rest it would fall to', () => {
  preset('rolypoly');
  set('tilt', 180);
  assert.match(text('r-period'), /^0\.\d\d s per swing, upright$/);
});

test('the plot scale stretches to keep the energy line at its true height', async () => {
  const { plotView } = await import('../src/draw.js');
  const prof = [{ theta: -Math.PI, height: 0.03 }, { theta: Math.PI, height: 0.1 }];
  const pv = plotView({ width: 900, height: 240 }, prof, 0.26);
  assert.ok(pv.y(0.26) >= pv.top, 'on the plot');
  assert.ok(pv.hi >= 0.26);
});

test('the map colours the egg by its count of rests and gives the shares of its area', () => {
  preset('rolypoly');
  const m = byId.map.getContext('2d');
  assert.ok((m.calls.fillRect || []).length > 1000, 'cells are painted');
  assert.ok((m.calls.clip || []).length > 0, 'the evolute is clipped to the outline');
  assert.match(text('map-sentence'), /^With the centre of mass where it is now, the toy has one way to rest\. That is the roly-poly region/);
  assert.match(text('r-map-shares'), /^one rest \d+% · two rests \d+%/);
});

test('clicking the ellipse map puts the centre of mass where it was clicked', async () => {
  preset('ellipse');
  const map = byId.map;
  map.dispatch('pointerdown', { clientX: map.width / 2, clientY: map.height / 2 });
  map.dispatch('pointerup', {});
  run();
  assert.equal(byId.share.value, '50', 'a weight is given a share so it can move the centre');
  assert.match(text('map-sentence'), /two ways to rest/);
  assert.equal(text('status'), '');
  // A point 2 cm right of the middle: the centre of mass lands there, so
  // standing upright it is 4.8 cm up and 2.0 cm to the side.
  const { mapView } = await import('../src/draw.js');
  const { outline } = await import('../src/shapes.js');
  const pts = outline(SHAPES.ellipse, 360);
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  const mv = mapView(map, { x0: Math.min(...xs) - 0.004, x1: Math.max(...xs) + 0.004, y0: Math.min(...ys) - 0.004, y1: Math.max(...ys) + 0.004 });
  const target = mv.toPx({ x: 0.02, y: 0 });
  map.dispatch('pointerdown', { clientX: target.x, clientY: target.y });
  map.dispatch('pointerup', {});
  run();
  assert.equal(text('r-com'), '4.8 cm above the floor, 2.0 cm right of the contact point');
  // Far out to the side the weight cannot reach at half the mass.
  map.dispatch('pointerdown', { clientX: map.width * 0.8, clientY: map.height / 2 });
  map.dispatch('pointerup', {});
  run();
  assert.match(text('status'), /cannot go far enough/);
  set('share', 90);
  map.dispatch('pointerdown', { clientX: map.width * 0.99, clientY: map.height / 2 });
  map.dispatch('pointerup', {});
  run();
  assert.match(text('status'), /Even at the largest share/);
});

test('a disc weighted at its centre is described on the map too', () => {
  preset('wheel');
  assert.equal(text('r-map-shares'), 'one rest 100%');
  byId['centre-weight'].click();
  run();
  assert.match(text('map-sentence'), /rests anywhere/);
});
