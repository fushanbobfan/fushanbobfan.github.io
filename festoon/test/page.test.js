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
  if (m[1] === 'input') Object.assign(el, { value: get('value'), min: get('min'), max: get('max'), step: get('step'), checked: /\bchecked\b/.test(attrs) });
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

const text = (id) => byId[id].textContent;
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
  run();
};
const preset = (key) => {
  presets.find((b) => b.dataset.preset === key).click();
  run();
};
const canvas = byId.scene;
const calls = (name) => (canvas.getContext('2d').calls[name] || []).length;

test('every element the script looks up by id is on the page, and every preset has a button', () => {
  const ids = new Set([...mainSource.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 20, `${ids.size}`);
  for (const id of ids) assert.ok(byId[id], id);
  assert.deepEqual(presets.map((b) => b.dataset.preset).sort(), Object.keys(PRESETS).sort());
});

test('presets land on slider steps and leave the chain some slack', () => {
  const onSlider = (id, v) => {
    const { min, max, step } = byId[id];
    assert.ok(v >= Number(min) && v <= Number(max), `${id} ${v}`);
    const steps = (v - Number(min)) / Number(step);
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, `${id} ${v}`);
  };
  for (const p of Object.values(PRESETS)) {
    onSlider('span', p.span);
    onSlider('rise', p.rise);
    onSlider('length', p.length);
    assert.ok(p.length > 1.005 * Math.hypot(p.span, p.rise));
  }
});

test('the page opens on a 12 m chain between level posts 10 m apart', () => {
  run();
  assert.equal(text('span-value'), '10.0 m');
  assert.equal(text('rise-value'), 'level with the left');
  assert.equal(text('length-value'), '12.0 m');
  assert.equal(text('r-sag'), '2.92 m');
  assert.match(text('r-span'), /10.0 m apart, level; chain 20.0% longer than the gap/);
  assert.match(text('r-pull-h'), /0.39 × the chain's weight/);
  assert.match(text('shape-sentence'), /close, but not the same curve/);
  assert.ok(calls('ellipse') > 0, 'links are drawn');
});

test('the chain falls from its V and comes to rest on the catenary', () => {
  run(1);
  assert.match(text('settle-sentence'), /still moving/);
  run(900);
  assert.match(text('settle-sentence'), /at rest, every joint within \d+(\.\d+)? mm/);
});

test('a chain shorter than the gap pulls the posts together', () => {
  preset('line');
  set('length', 5);
  assert.match(text('status'), /posts moved closer/);
  const span = Number(byId.span.value);
  assert.ok(span < 5 && span > 4.9, `${span}`);
  assert.match(text('pull-sentence'), /halve the sag/);
});

test('moving the right post up changes which side pulls harder', () => {
  preset('garland');
  set('rise', 3);
  assert.equal(text('rise-value'), '3.00 m higher');
  const left = Number(text('r-pull-left').split(' ')[0]);
  const right = Number(text('r-pull-right').split(' ')[0]);
  assert.ok(right > left, `${left} ${right}`);
  set('rise', -2);
  assert.equal(text('rise-value'), '2.00 m lower');
});

test('dragging a post moves it and the chain follows', () => {
  preset('garland');
  run(600);
  const before = text('r-span');
  // Find where the right post is drawn: the last arc drawn at full radius.
  const arcs = canvas.getContext('2d').calls.arc;
  const post = arcs[arcs.length - 1];
  canvas.dispatch('pointerdown', { clientX: post[0], clientY: post[1] });
  canvas.dispatch('pointermove', { clientX: post[0] - 60, clientY: post[1] - 60 });
  canvas.dispatch('pointerup', {});
  run();
  assert.notEqual(text('r-span'), before);
  assert.match(text('r-span'), /the right .* higher/);
});

test('pause stops the chain and shake starts it again', () => {
  preset('necklace');
  byId.pause.click();
  assert.equal(byId.pause.textContent, 'Resume');
  assert.equal(byId.pause.getAttribute('aria-pressed'), 'true');
  byId.shake.click();
  assert.equal(byId.pause.textContent, 'Pause');
});

test('fewer links draw a coarser chain; hiding the curves stops drawing them', () => {
  set('links', 10);
  assert.equal(text('links-value'), '10');
  byId['show-catenary'].checked = false;
  byId['show-parabola'].checked = false;
  byId['show-pull'].checked = false;
  const ctx = canvas.getContext('2d');
  ctx.calls.setLineDash = [];
  run();
  // Dashed curves set a dash pattern; with both hidden none is set.
  assert.equal(ctx.calls.setLineDash.length, 0);
});

test('the shortest chain keeps the posts 2 m apart and lowers the right one instead', () => {
  preset('uneven');
  set('span', 2);
  set('rise', 6);
  set('length', 2.5);
  const span = Number(byId.span.value);
  const rise = Number(byId.rise.value);
  assert.equal(span, 2);
  assert.ok(rise > 0 && rise < 1.5, `${rise}`);
  assert.ok(Math.hypot(span, rise) < 2.5, 'the chain still reaches');
  assert.doesNotMatch(text('r-sag'), /NaN/);
});

test("moving a post while paused carries the chain's end with it", () => {
  set('links', 40);
  preset('garland');
  run(300);
  if (byId.pause.textContent === 'Pause') byId.pause.click();
  set('span', 3);
  const arcs = canvas.getContext('2d').calls.arc;
  const post = arcs[arcs.length - 1];
  const ellipses = canvas.getContext('2d').calls.ellipse;
  // The last oval is the second link from the right post; ovals are two
  // links apart, so it lies about one and a half links from the post.
  const last = ellipses[ellipses.length - 1];
  const before = ellipses[ellipses.length - 2];
  const twoLinks = Math.hypot(last[0] - before[0], last[1] - before[1]);
  const reach = Math.hypot(last[0] - post[0], last[1] - post[1]);
  assert.ok(reach < 1.2 * twoLinks, `the chain still reaches the moved post: ${reach} px, links ${twoLinks / 2} px`);
  byId.drop.click();
  assert.equal(byId.pause.textContent, 'Pause', 'dropping again lets it fall');
});

test('the simulation keeps time by the clock, not by the number of frames', () => {
  preset('garland');
  // Frames 1/120 s apart for half a second, against 1/60 s apart.
  const fall = (gap) => {
    preset('garland');
    // One frame to start the clock, then half a second of frames.
    let t = 1000;
    const first = [...frames.values()];
    frames.clear();
    for (const fn of first) fn(t);
    for (let k = 0; k < Math.round(0.5 / gap); k++) {
      const pending = [...frames.values()];
      frames.clear();
      t = 1000 + (k + 1) * gap * 1000;
      for (const fn of pending) fn(t);
    }
    return text('r-sag') && byId.scene.getContext('2d').calls.ellipse.slice(-20).map((c) => c[1]);
  };
  const a = fall(1 / 60);
  for (const gap of [1 / 120, 1 / 144, 0.1]) {
    const b = fall(gap);
    const worst = Math.max(...a.map((y, i) => Math.abs(y - b[i])));
    assert.ok(worst < 1, `frames ${gap * 1000} ms apart: positions after 0.5 s differ by ${worst} px`);
  }
});

test('the arch below opens on the chain upside down, which stands', () => {
  assert.equal(byId['arch-shape'].value, 'catenary');
  assert.match(text('arch-sentence'), /^This arch stands\./);
  assert.match(text('arch-sentence'), /hanging chain's own shape/);
  assert.equal(text('r-arch-min'), 'under 1.0 mm');
  assert.ok(byId.arch.getContext('2d').calls.closePath.length >= 32, 'every block is drawn');
});

test('a semicircle stands at 60 cm and falls at 40 cm', () => {
  const pick = (id, v) => {
    byId[id].value = String(v);
    byId[id].dispatch('input');
  };
  pick('arch-shape', 'semicircle');
  assert.equal(byId['arch-rise'].disabled, true);
  assert.match(text('arch-rise-value'), /5.00 m, set by the shape/);
  pick('arch-thickness', 0.6);
  assert.match(text('arch-sentence'), /^This arch stands/);
  assert.match(text('r-arch-min'), /^54 cm/);
  pick('arch-thickness', 0.4);
  assert.match(text('arch-sentence'), /^This arch falls/);
  assert.match(text('r-arch-margin'), /^none: \d+% of the thickness outside/);
  pick('arch-shape', 'parabola');
  assert.equal(byId['arch-rise'].disabled, false);
});

test('the arch can copy the chain\'s sag', () => {
  preset('garland');
  byId['arch-from-chain'].click();
  assert.equal(byId['arch-shape'].value, 'catenary');
  // Garland: sag 2.35 m over 6 m, so 3.9 m over the arch's 10 m.
  assert.equal(byId['arch-rise'].value, '3.9');
  assert.equal(text('arch-rise-value'), '3.90 m');
});

test('the bridge cable moves from catenary to parabola as the road takes the weight', () => {
  const pick = (id, v) => {
    byId[id].value = String(v);
    byId[id].dispatch('input');
  };
  assert.equal(text('deck-share-value'), '80%');
  assert.match(text('bridge-sentence'), /closer to the parabola/);
  pick('cable-sag', 40);
  pick('deck-share', 0);
  assert.equal(text('deck-share-value'), 'none');
  assert.equal(text('r-bridge-cat'), 'none: the cable is the catenary');
  assert.match(text('bridge-sentence'), /just the hanging chain/);
  pick('deck-share', 1);
  assert.equal(text('r-bridge-par'), 'none: the cable is the parabola');
  assert.equal(text('r-bridge-cat'), '1.47 m');
  assert.match(text('bridge-sentence'), /exactly a parabola/);
  assert.match(text('r-bridge-tower'), /leaving the tower \d+° below level/);
  const ctx = byId.bridge.getContext('2d');
  assert.ok(ctx.calls.fillRect.length >= 3, 'water and two towers');
});
