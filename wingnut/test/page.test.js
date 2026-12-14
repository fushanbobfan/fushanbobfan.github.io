// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that record drawing calls, and animation frames
// run by hand, each one a sixtieth of a second.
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
    attributes: {},
    setAttribute(name, value) {
      el.attributes[name] = String(value);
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
      el.ctx ||= new Proxy({ canvas: el, calls: {} }, {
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
    el.options = [...block.matchAll(/<option value="([^"]*)"/g)].map((o) => ({ value: o[1], textContent: '' }));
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
const { BODIES } = await import('../src/body.js');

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
  assert.ok(ids.size >= 15, `${ids.size}`);
  for (const id of ids) assert.ok(byId[id], id);
  for (const k of [0, 1, 2]) assert.ok(byId[`legend-${k}`], `legend-${k}`);
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('presets name real bodies and land on the controls\' steps', () => {
  const opts = (id) => byId[id].options.map((o) => o.value);
  for (const [key, p] of Object.entries(PRESETS)) {
    assert.ok(BODIES[p.body] && opts('body').includes(p.body), key);
    assert.ok(opts('axis').includes(String(p.axis)), key);
    assert.ok(opts('speed').includes(p.speed), key);
    for (const [id, v] of [['wobble', p.wobble], ['rate', p.rate]]) {
      const { min, max, step } = byId[id];
      assert.ok(v >= Number(min) && v <= Number(max), `${key} ${id}`);
      const n = (v - Number(min)) / Number(step);
      assert.ok(Math.abs(n - Math.round(n)) < 1e-9, `${key} ${id} on a step`);
    }
  }
});

test('the page opens on a racket spun about its middle axis, and it flips on schedule', () => {
  run();
  assert.equal(text('wobble-value'), '1°');
  assert.equal(text('rate-value'), '3 turns a second');
  assert.match(text('spin-sentence'), /^Spun about its middle axis \(across the head, in its plane\), the tennis racket cannot keep its spin\./);
  assert.equal(byId.axis.options[1].textContent, 'across the head, in its plane (middle moment)');
  assert.equal(text('legend-0'), 'about the axis along the handle');
  assert.equal(text('r-moments'), '1 : 7.21 : 8.18');
  assert.equal(byId.wobble.attributes['aria-valuetext'], '1°');
  assert.equal(byId['legend-axis'].dataset.axis, '1');
  assert.match(text('r-flip'), /^every 0\.\d\d s$/);
  const predicted = Number(text('r-flip').match(/[\d.]+/)[0]);
  assert.ok((scene.getContext('2d').calls.fill || []).length > 20, 'the racket is drawn');
  // Four seconds of spin at quarter speed is sixteen seconds of frames.
  run(60 * 16);
  assert.match(text('r-seen'), /^\d+ flips, every 0\.\d\d s on average \(as predicted\)$/);
  const seen = Number(text('r-seen').match(/every ([\d.]+)/)[1]);
  assert.ok(Math.abs(seen - predicted) <= 0.011, `${seen} vs ${predicted}`);
  assert.match(text('r-time'), /^4\.\d\d s, shown at quarter speed$/);
  assert.match(text('r-drift'), /^both held to 1 part in 10([⁷⁸⁹]|¹[⁰-⁹])$/);
  assert.ok((byId.plot.getContext('2d').calls.lineTo || []).length > 400, 'the trace is drawn');
});

test('about its handle the racket keeps its spin and never flips', () => {
  preset('handle');
  assert.equal(byId.axis.value, '0');
  assert.match(text('spin-sentence'), /keeps its spin\. A tilt of 5° only circles round that axis/);
  assert.equal(byId['legend-axis'].dataset.axis, '0');
  assert.equal(text('r-flip'), 'does not turn over');
  run(60 * 8);
  assert.equal(text('r-seen'), 'none, and none to come');
});

test('a big enough tilt carries even a steady spin past the edge', () => {
  preset('edge');
  assert.equal(text('wobble-value'), '40°');
  assert.match(text('spin-sentence'), /past the edge of the stable spin/);
  assert.match(text('r-growth'), /past the edge/);
  set('wobble', 1);
  assert.equal(text('wobble-value'), '10°');
  assert.equal(byId.wobble.attributes['aria-valuetext'], '10°');
  assert.match(text('spin-sentence'), /keeps its spin/);
});

test('a smaller tilt makes the wait for each flip longer', () => {
  preset('racket');
  const gap = () => Number(text('r-flip').match(/[\d.]+/)[0]);
  const at1 = gap();
  set('wobble', -2);
  assert.equal(text('wobble-value'), '0.01°');
  const slow = gap();
  assert.ok(slow > at1 * 1.5, `${slow} vs ${at1}`);
  set('rate', 6);
  assert.ok(Math.abs(gap() - slow / 2) <= 0.01, `spinning twice as fast halves the wait: ${gap()} vs ${slow}`);
});

test('pausing stops the clock and the space bar resumes it', () => {
  preset('phone');
  run(10);
  byId.pause.click();
  assert.equal(byId.pause.attributes['aria-pressed'], 'true');
  assert.equal(text('status'), 'Paused.');
  const t = text('r-time');
  run(30);
  assert.equal(text('r-time'), t);
  scene.dispatch('keydown', { key: ' ' });
  run(30);
  assert.notEqual(text('r-time'), t);
  assert.equal(text('status'), '');
});

test('tossing again starts the clock over, and every body can be spun', () => {
  for (const key of Object.keys(BODIES)) {
    set('body', key, 'change');
    run(5);
    byId.toss.click();
    assert.match(text('r-time'), /^0\.00 s/);
    assert.match(text('spin-sentence'), new RegExp(`the ${BODIES[key].name} cannot keep its spin`));
  }
});

test('dragging the scene turns the camera', () => {
  preset('racket');
  byId.pause.click();
  const before = scene.getContext('2d').calls.lineTo.length;
  const last = () => JSON.stringify(scene.getContext('2d').calls.lineTo.slice(-4));
  const a = last();
  scene.dispatch('pointerdown', { clientX: 100, clientY: 100 });
  scene.dispatch('pointermove', { clientX: 220, clientY: 140 });
  scene.dispatch('pointerup', {});
  assert.ok(scene.getContext('2d').calls.lineTo.length > before);
  assert.notEqual(last(), a);
  const b = last();
  scene.dispatch('keydown', { key: 'ArrowUp' });
  assert.notEqual(last(), b, 'the arrow keys tilt the view too');
  scene.dispatch('keydown', { key: 'ArrowLeft' });
  byId.pause.click();
});

test('a large tilt about a steady axis circles at the rate of its exact period, not the small-tilt rate', async () => {
  const { buildBody } = await import('../src/body.js');
  const { launch, motionPeriod } = await import('../src/spin.js');
  set('body', 'wingnut', 'change');
  set('axis', '2', 'change');
  set('wobble', 1.6);
  const w = buildBody('wingnut');
  const st = launch(w.moments, 2, 3 * 2 * Math.PI, 10 ** 1.6 * (Math.PI / 180));
  const f = (1 / motionPeriod(w.moments, st.w).period).toFixed(1);
  assert.equal(f, '1.1');
  assert.match(text('spin-sentence'), new RegExp(`circles round that axis, ${f.replace('.', '\\.')} times a second`));
  assert.equal(text('r-growth'), `circles the axis ${f} times a second, never growing`);
});

test('the middle-axis sentence promises doubling only once the tilt is growing', () => {
  preset('racket');
  assert.match(text('spin-sentence'), /soon starts doubling every 0\.04 s/);
  assert.equal(text('r-growth'), 'once it starts growing, doubles every 0.04 s');
});

test('the momentum sphere is drawn with the separatrix and the path, and names the loop being followed', () => {
  preset('racket');
  run(20);
  const q = byId.sphere.getContext('2d');
  assert.ok((q.calls.lineTo || []).length > 1000, 'loops are drawn');
  assert.match(text('r-path'), /^a wide loop round the axis of (largest|smallest) moment, passing near both ends of the middle axis it started near$/);
  preset('handle');
  assert.equal(text('r-path'), 'a loop that stays round the axis of smallest moment: the spin holds');
});

test('clicking the sphere near the end of the middle axis tosses the body from there', async () => {
  const { makeView, sphereScale } = await import('../src/draw.js');
  preset('handle');
  const sphere = byId.sphere;
  const { width, height } = sphere;
  const view = makeView(width, height, sphereScale(width, height), 3.9, 0.45);
  const tip = view.project([0.03, 0.999, 0.03]);
  sphere.dispatch('pointerdown', { clientX: tip[0], clientY: tip[1] });
  sphere.dispatch('pointerup', { clientX: tip[0], clientY: tip[1] });
  run();
  assert.equal(byId.axis.value, '1');
  assert.match(text('status'), /^Started from the point picked on the sphere, [\d.]+° off the middle axis \(across the head, in its plane\)\.$/);
  assert.match(text('spin-sentence'), /cannot keep its spin/);
  assert.match(text('r-flip'), /^every \d\.\d\d s$/);
  assert.equal(text('wobble-value'), byId.wobble.attributes['aria-valuetext']);
  run(60 * 12);
  assert.match(text('r-seen'), /as predicted/);
  // A click off the sphere does nothing.
  const before = text('r-time');
  sphere.dispatch('pointerdown', { clientX: 2, clientY: 2 });
  sphere.dispatch('pointerup', { clientX: 2, clientY: 2 });
  assert.equal(text('r-time'), before);
});

test('dragging the sphere turns it without tossing, and so do the arrow keys', () => {
  preset('racket');
  run(5);
  const sphere = byId.sphere;
  const q = sphere.getContext('2d');
  const last = () => JSON.stringify(q.calls.arc.slice(-8));
  const a = last();
  const t = text('r-time');
  sphere.dispatch('pointerdown', { clientX: 300, clientY: 200 });
  sphere.dispatch('pointermove', { clientX: 360, clientY: 230 });
  sphere.dispatch('pointerup', { clientX: 360, clientY: 230 });
  assert.equal(text('r-time'), t, 'no new toss');
  assert.notEqual(last(), a);
  const b = last();
  sphere.dispatch('keydown', { key: 'ArrowDown' });
  assert.notEqual(last(), b);
  // Turn it back for the tests that follow.
  sphere.dispatch('keydown', { key: 'ArrowUp' });
  sphere.dispatch('pointerdown', { clientX: 360, clientY: 230 });
  sphere.dispatch('pointermove', { clientX: 300, clientY: 200 });
  sphere.dispatch('pointerup', { clientX: 300, clientY: 200 });
  const round = (j) => JSON.stringify(JSON.parse(j).map((r) => r.map((v) => Math.round(v * 1e6) / 1e6)));
  assert.equal(round(last()), round(a));
  preset('racket');
});

test('a new spin rate keeps the direction picked on the sphere', async () => {
  const { makeView, sphereScale } = await import('../src/draw.js');
  preset('racket');
  const sphere = byId.sphere;
  const { width, height } = sphere;
  const tip = makeView(width, height, sphereScale(width, height), 3.9, 0.45).project([0.5, 0.7, 0.5099]);
  sphere.dispatch('pointerdown', { clientX: tip[0], clientY: tip[1] });
  sphere.dispatch('pointerup', { clientX: tip[0], clientY: tip[1] });
  run();
  const status = text('status');
  const tilt = text('wobble-value');
  assert.match(status, /^Started from the point picked/);
  set('rate', 5);
  assert.equal(text('wobble-value'), tilt, 'the same direction');
  assert.equal(text('status'), status);
  byId.toss.click();
  run();
  assert.equal(text('wobble-value'), tilt, 'tossing again keeps it too');
  assert.equal(text('status'), status, 'and still says where it started');
  set('wobble', 0);
  assert.equal(text('wobble-value'), '1°', 'moving the tilt slider goes back to the controls');
});

test('a click on a sphere drawn smaller, inside a border, picks the point under the pointer', async () => {
  const { makeView, sphereScale } = await import('../src/draw.js');
  preset('handle');
  const sphere = byId.sphere;
  const { width, height } = sphere;
  // Shown 322 px wide with a 1 px border: 320 px of canvas inside it.
  const shown = 320 / width;
  sphere.getBoundingClientRect = () => ({ left: 10, top: 20, width: 322, height: height * shown + 2 });
  Object.assign(sphere, { clientWidth: 320, clientLeft: 1, clientTop: 1 });
  try {
    const m = Math.hypot(1, 0.012);
    const tip = makeView(width, height, sphereScale(width, height), 3.9, 0.45).project([0, 1 / m, 0.012 / m]);
    const at = { clientX: 10 + 1 + tip[0] * shown, clientY: 20 + 1 + tip[1] * shown };
    sphere.dispatch('pointerdown', at);
    sphere.dispatch('pointerup', at);
    run();
    assert.equal(byId.axis.value, '1');
    const { launchFrom } = await import('../src/spin.js');
    const { nearestAxis } = await import('../src/sphere.js');
    const { formatDegrees } = await import('../src/readout.js');
    const { buildBody } = await import('../src/body.js');
    const n = Math.hypot(0, 1, 0.012);
    const w = launchFrom(buildBody('racket').moments, [0, 1 / n, 0.012 / n], 1).w;
    assert.equal(text('wobble-value'), formatDegrees((nearestAxis(w).angle * 180) / Math.PI));
  } finally {
    delete sphere.getBoundingClientRect;
    sphere.getBoundingClientRect = () => ({ left: 0, top: 0, width: sphere.width, height: sphere.height });
    delete sphere.clientWidth;
    delete sphere.clientLeft;
    delete sphere.clientTop;
  }
});

test('Enter on the sphere tosses from the point facing the viewer', () => {
  preset('racket');
  byId.sphere.dispatch('keydown', { key: 'Enter' });
  run();
  assert.match(text('status'), /^Started from the point picked on the sphere/);
});

test('changing the body while paused clears a picked start and says it is paused', () => {
  preset('racket');
  byId.pause.click();
  byId.sphere.dispatch('keydown', { key: 'Enter' });
  run();
  assert.match(text('status'), /^Started from the point picked/);
  set('body', 'phone', 'change');
  assert.equal(text('status'), 'Paused.');
  byId.pause.click();
  preset('racket');
});

test('a steady spin losing energy ends up end over end, as Explorer 1 did', () => {
  preset('drain');
  assert.equal(byId.loss.value, '0.1');
  assert.equal(text('loss-value'), '0.10 per second');
  assert.match(text('spin-sentence'), /would keep its spin if nothing drained its energy/);
  assert.match(text('loss-sentence'), /, (100|99)% of the starting energy left/);
  assert.match(text('loss-sentence'), /Explorer 1/);
  assert.equal(text('r-path'), 'now a loop round the axis of smallest moment, the axis it was spun about');
  run(60 * 25);
  assert.equal(text('r-path'), 'now a loop round the axis of largest moment');
  assert.equal(text('r-flip'), 'no longer: it now spins about the axis of largest moment');
  assert.match(text('r-drift'), /^angular momentum held to 1 part in 10.*; energy 1\d% of the start$/);
  const flips = text('r-seen');
  run(60 * 5);
  assert.equal(text('r-seen'), flips, 'wobbles about the new axis are not counted as flips');
  preset('racket');
  assert.equal(byId.loss.value, '0', 'presets without a drain turn it off');
  assert.equal(text('loss-sentence'), '');
});

test('turning on the drain mid-spin changes the story the page tells', () => {
  preset('racket');
  run(10);
  assert.match(text('spin-sentence'), /Nothing pushes it/);
  set('loss', 0.2);
  assert.doesNotMatch(text('spin-sentence'), /Nothing pushes it/);
  assert.match(text('r-flip'), /changing as energy drains|not now|at most once more|no longer/);
  assert.match(text('r-seen'), /^(none yet|\d+ flips?)/);
  assert.doesNotMatch(text('r-seen'), /prediction|predicted/);
  set('loss', 0);
  preset('racket');
});

test('with the drain on, the page promises no fixed flip interval and says the tilt grows', () => {
  preset('drain');
  assert.equal(text('r-growth'), 'grows as energy drains: without the drain it would only circle the axis');
  preset('racket');
  set('loss', 0.1);
  assert.doesNotMatch(text('spin-sentence'), /turning over every/);
  assert.match(text('spin-sentence'), /at changing intervals/);
  run(60);
  assert.match(text('loss-sentence'), /^Energy is draining/);
  set('loss', 0);
  assert.equal(text('loss-value'), 'none');
  assert.match(text('loss-sentence'), /^The drain is off now\./);
  assert.doesNotMatch(text('r-flip'), /changing as energy drains/);
  assert.match(text('r-drift'), /energy \d+% of the start$/);
  preset('racket');
});

test('the sphere paragraph does not promise a fixed loop when energy drains', () => {
  assert.match(html, /unless energy drains out of it, the body keeps its energy/);
});

test('pausing and turning the drain off after it has drained describes the spin as it is now', () => {
  preset('drain');
  run(60 * 10);
  byId.pause.click();
  set('loss', 0);
  assert.match(text('spin-sentence'), /the drain is off now/);
  assert.match(text('r-growth'), /^changed as energy drained/);
  assert.match(text('loss-sentence'), /^The drain is off now\./);
  byId.pause.click();
  preset('racket');
});
