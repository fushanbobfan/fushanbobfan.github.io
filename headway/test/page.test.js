// Runs the page script against a small stand-in for the DOM: elements built
// from index.html, canvases that ignore drawing, and animation frames run by
// hand, each one a twentieth of a second.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs) {
  const listeners = {};
  const el = {
    ...attrs,
    textContent: '',
    attributes: {},
    setAttribute(name, value) {
      el.attributes[name] = String(value);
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
    append() {},
    replaceChildren(...children) {
      el.options = children;
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: el.width, height: el.height }),
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|dd|span|td|caption)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const attrs = `${m[2]} ${m[4]}`;
  const get = (name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  const el = element({ id: m[3], value: get('value'), min: get('min'), max: get('max'), step: get('step') });
  if (m[1] === 'canvas') Object.assign(el, { width: Number(get('width')), height: Number(get('height')) });
  if (m[1] === 'select') {
    const block = html.slice(m.index, html.indexOf('</select>', m.index));
    el.value = (block.match(/<option value="([^"]*)" selected>/) || [])[1] ?? '';
    el.options = [...block.matchAll(/<option value="([^"]*)"/g)].map((o) => o[1]);
  }
  byId[m[3]] = el;
}
const presets = [...html.matchAll(/<button type="button" data-preset="(\w+)">/g)].map((m) =>
  element({ dataset: { preset: m[1] } }),
);

let pending = [];
let clock = 0;
globalThis.document = {
  createElement: () => ({}),
  getElementById: (id) => byId[id],
  querySelectorAll: (sel) => (sel === '[data-preset]' ? presets : []),
};
globalThis.requestAnimationFrame = (fn) => pending.push(fn);
const run = (seconds) => {
  for (let i = 0; i < seconds * 20; i++) {
    const now = pending;
    pending = [];
    clock += 50;
    for (const fn of now) fn(clock);
  }
};

const { PRESETS } = await import('../src/main.js');
const { trackPoint } = await import('../src/draw.js');
const text = (id) => byId[id].textContent;
const preset = (key) => presets.find((b) => b.dataset.preset === key).click();
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};

test('every element the script looks up is on the page, and every preset has a button', () => {
  const ids = [...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]);
  assert.ok(new Set(ids).size >= 14);
  for (const id of ids) assert.ok(byId[id], id);
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('presets land on the controls\' steps', () => {
  for (const [key, p] of Object.entries(PRESETS)) {
    for (const id of ['buses', 'demand', 'board']) {
      const { min, max, step } = byId[id];
      const n = (p[id] - Number(min)) / Number(step);
      assert.ok(p[id] >= Number(min) && p[id] <= Number(max) && Math.abs(n - Math.round(n)) < 1e-9, `${key} ${id}`);
    }
    assert.ok(byId.arrive.options.includes(p.arrive));
    assert.ok(byId.controls.options.includes(String(p.controls)));
  }
});

test('the page opens on an ordinary morning that falls into bunches', () => {
  assert.equal(text('demand-value'), 'one every 50 s');
  assert.equal(text('board-value'), '5 s');
  assert.equal(text('bunch-sentence'), 'All 4 buses are running apart.');
  assert.match(text('r-plan'), /every 11 min 17 s/);
  run(70);
  assert.match(text('bunch-sentence'), /running together/);
});

test('clockwork holds until a bus is held up', () => {
  preset('clockwork');
  run(80);
  assert.equal(text('bunch-sentence'), 'All 4 buses are running apart.');
  assert.equal(text('r-gaps'), '11 min 40 s to 11 min 40 s');
  byId.hold.click();
  assert.match(text('status'), /Bus 1 is held up/);
  run(5);
  assert.equal(text('status'), '');
  run(80);
  assert.match(text('bunch-sentence'), /running together/);
});

test('clicking a bus holds that bus, and clicking the road does nothing', () => {
  preset('clockwork');
  const at = (u) => {
    const p = trackPoint(u);
    return { clientX: p.x, clientY: p.y };
  };
  byId.loop.dispatch('click', at(3));
  assert.match(text('status'), /^Bus 2 /);
  set('buses', 4);
  assert.equal(text('status'), '');
  byId.loop.dispatch('click', at(4.5));
  assert.equal(text('status'), '');
});

test('pause stops the clock, and a control starts the morning over', () => {
  preset('morning');
  run(10);
  byId.pause.click();
  const loads = text('r-gaps');
  run(10);
  assert.equal(text('r-gaps'), loads);
  assert.equal(text('pause'), 'Run');
  set('board', 3);
  assert.equal(text('r-gaps'), 'no calls yet');
  assert.match(text('growth-sentence'), /In the 3 s/);
  byId.again.click();
  assert.equal(text('pause'), 'Pause');
});

test('too few buses for the passengers is said', () => {
  preset('full');
  assert.match(text('r-plan'), /^More people turn up/);
});

test('the waiting section starts empty, then sets the wait beside half the gap', () => {
  preset('morning');
  assert.equal(text('wait-sentence'), 'Let the buses run for a few minutes.');
  assert.equal(text('share-sentence'), '');
  run(130);
  assert.match(text('wait-sentence'), /^Over the last two hours .*, \d\.\d times as long\.$/);
  assert.match(text('share-sentence'), /most likely landed in one of those/);
  preset('clockwork');
  run(60);
  assert.match(text('wait-sentence'), /no more than they could expect/);
  assert.match(text('share-sentence'), /^The longest quarter of the gaps took up 25 of every 100 minutes, so people were spread/);
});

test('a rule brought in mid-run keeps the day going and sets both services side by side', () => {
  preset('morning');
  run(80);
  assert.match(text('bunch-sentence'), /running together/);
  assert.equal(text('ruled-wait'), '–');
  assert.match(text('alone-wait'), /min/);
  assert.equal(text('trade-sentence'), '');
  set('controls', 12);
  assert.match(text('rule-sentence'), /leave any stop until 11 min 17 s after/);
  assert.match(text('bunch-sentence'), /running together/);
  assert.match(text('trade-span'), /since the rule was set at 10:59$/);
  assert.equal(text('ruled-wait'), '–');
  run(80);
  assert.equal(text('trade-span'), 'The same passengers, over the last hour');
  assert.equal(text('bunch-sentence'), 'All 4 buses are running apart.');
  assert.match(text('trade-sentence'), /average wait is .* shorter .* better off\.$/);
  set('share', 80);
  assert.equal(text('share-value'), '80%');
  assert.match(text('rule-sentence'), /until 9 min 2 s after/);
  set('controls', 0);
  assert.equal(text('trade-sentence'), '');
  assert.match(text('rule-sentence'), /^No bus is held/);
});

test('the preset with a rule starts with it, and the others drop it', () => {
  preset('rule');
  assert.match(text('rule-sentence'), /any of the 4 control stops/);
  run(90);
  assert.equal(text('bunch-sentence'), 'All 4 buses are running apart.');
  preset('morning');
  assert.match(text('rule-sentence'), /^No bus is held/);
});

test('any bus can be held up from the controls, and the list follows the number of buses', () => {
  preset('clockwork');
  assert.deepEqual(byId['hold-bus'].options.map((o) => o.textContent), ['bus 1', 'bus 2', 'bus 3', 'bus 4']);
  byId['hold-bus'].value = '3';
  byId.hold.click();
  assert.match(text('status'), /^Bus 4 /);
  set('buses', 3);
  assert.equal(byId['hold-bus'].options.length, 3);
  assert.equal(byId['hold-bus'].value, '0');
});
