// Runs the page script against a small stand-in for the DOM, with timers run by
// hand and an audio context that only writes down what it is asked to play.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

function element(attrs = {}) {
  const listeners = {};
  const el = {
    textContent: '',
    children: [],
    ...attrs,
    attributes: {},
    setAttribute: (name, value) => { el.attributes[name] = value; },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    dispatch: (type, event = {}) => (listeners[type] || []).forEach((fn) => fn({ type, target: el, ...event })),
    click: () => el.dispatch('click'),
    append: (...kids) => el.children.push(...kids),
    replaceChildren: (...kids) => { el.children = kids; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 240, height: 240 }),
    drawn: '',
    parentElement: { scrollWidth: 720, clientWidth: 320, scrollLeft: 0 },
    // Keeps the points of the last picture.
    getContext: () => new Proxy({}, {
      get: (_, key) => (...args) => {
        if (key === 'fillRect' && args[0] === 0) el.drawn = '';
        if (['lineTo', 'fillRect', 'strokeRect'].includes(key)) el.drawn += args.map((v) => v.toFixed(2));
      },
      set: () => true,
    }),
  };
  return el;
}

const byId = {};
for (const m of html.matchAll(/<(input|select|canvas|button|output|p|tbody)\b([^>]*)\bid="([\w-]+)"([^>]*)>/g)) {
  const get = (name) => (`${m[2]} ${m[4]}`.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1];
  byId[m[3]] = element({ value: get('value') });
}
byId.part.value = 'chord';
byId.interval.value = 'major';
byId.octave.value = '0';
byId.gives = element();

const played = [];
const moved = [];
let frames = [];
let released = 0;
let stops = [];
let audio;
let still = false;
globalThis.matchMedia = () => ({ get matches() { return still; } });
const gains = [];
const levels = [];
let timers = [];
const onWindow = {};
globalThis.addEventListener = (type, fn) => { onWindow[type] = fn; };
globalThis.location = { hash: '#kirnberger' };
globalThis.history = { replaceState: (_, __, hash) => { location.hash = hash; } };
globalThis.document = { getElementById: (id) => byId[id], createElement: () => element() };
let lastTimer = 0;
globalThis.setTimeout = (fn, _, ...args) => {
  timers.push(Object.assign(() => fn(...args), { id: ++lastTimer }));
  return lastTimer;
};
globalThis.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
globalThis.requestAnimationFrame = (fn) => frames.push(fn);
globalThis.cancelAnimationFrame = () => { frames = []; };
globalThis.AudioContext = class {
  constructor() { audio = this; }
  currentTime = 0;
  resume() {}
  createPeriodicWave() {}
  param() {
    return { value: 0, setValueAtTime() {}, linearRampToValueAtTime: (v) => levels.push(v), cancelScheduledValues() {}, setTargetAtTime: (v) => { if (v === 0) released++; else moved.push(v); } };
  }
  createGain() {
    const node = { gain: this.param(), connect: (to) => to };
    gains.push(node.gain);
    return node;
  }
  createOscillator() {
    const osc = { frequency: this.param(), setPeriodicWave() {}, connect: (to) => to, stop: (t) => stops.push(t), start: () => played.push(osc.frequency.value) };
    return osc;
  }
};

await import('../src/main.js');
const text = (id) => byId[id].textContent;
const set = (id, value) => {
  byId[id].value = String(value);
  byId[id].dispatch('input');
};
const heard = (act) => {
  played.length = 0;
  act();
  return played.map((f) => f / played[0]);
};
const close = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

test('every element the script looks up is on the page', () => {
  for (const [, id] of mainSource.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(byId[id], id);
});

test('the page opens on the tuning in its address', () => {
  assert.equal(byId.tuning.value, 'kirnberger');
  assert.match(text('chord-sentence'), /major third from C to E is pure\.$/);
  location.hash = '';
  onWindow.hashchange();
});

test('with no address the page shows equal temperament, with the full stack', () => {
  assert.equal(byId.tuning.value, 'equal');
  assert.equal(text('stack-value'), '12');
  assert.match(text('chord-sentence'), /^C major: .* 13\.7 cents wide\.$/);
  assert.equal(byId.chords.children.length, 12);
  assert.equal(byId.tuning.children.length, 7);
});

test('pure chords sound in whole-number ratios, tuned ones as the tuning has them', () => {
  assert.ok(close(heard(() => byId.pure.click()), [1, 5 / 4, 3 / 2]));
  assert.ok(close(heard(() => byId.tuned.click()), [1, 2 ** (4 / 12), 2 ** (7 / 12)]));
  set('tuning', 'meantone');
  assert.ok(close(heard(() => byId.tuned.click()).slice(0, 2), [1, 5 / 4]));
  byId.part.value = 'fifth';
  assert.ok(close(heard(() => byId.pure.click()), [1, 3 / 2]));
});

test('clicking the wheel picks and plays what is there', () => {
  // The page shows the drawing at half size here.
  const heardChord = heard(() => byId.wheel.dispatch('click', { clientX: 120, clientY: 120 + 137 / 2 }));
  assert.equal(heardChord.length, 3);
  assert.equal(byId.root.value, '6');
  assert.match(text('chord-sentence'), /^F♯ major/);
  assert.equal(heard(() => byId.wheel.dispatch('click', { clientX: 122, clientY: 20 })).length, 2);
  assert.equal(byId.part.value, 'fifth');
  assert.equal(heard(() => byId.wheel.dispatch('click', { clientX: 120, clientY: 120 })).length, 0);
});

test('the stack climbs a fifth at a time and ends on both Cs; the slider breaks it off', () => {
  byId.climb.click();
  assert.equal(text('stack-value'), '0');
  assert.equal(byId['stack-sentence'].attributes['aria-live'], 'off');
  for (let i = 1; i <= 11; i++) assert.equal(heard(() => timers.splice(0).forEach((fn) => fn())).length, 1);
  assert.equal(text('stack-value'), '11');
  const both = heard(() => timers.splice(0).forEach((fn) => fn()));
  assert.ok(close(both, [1, 3 ** 12 / 2 ** 19]));
  assert.equal(text('stack-value'), '12');
  assert.equal(byId['stack-sentence'].attributes['aria-live'], 'polite');
  byId.climb.click();
  set('stack', 5);
  assert.equal(timers.length, 0);
  assert.match(text('stack-sentence'), /^5 fifths land on B/);
});

test('the beats section follows the chord and the tuning', () => {
  set('tuning', 'equal');
  set('root', 0);
  assert.equal(text('off-value'), '13.7 cents wide');
  assert.match(text('meet-sentence'), /Five times the frequency of C is 1308\.1 Hz, and four times the frequency of E is 1318\.5 Hz/);
  assert.match(text('rate-sentence'), /throb 10\.4 times a second/);
  set('octave', 1);
  assert.match(text('rate-sentence'), /20\.8 Hz apart, too fast/);
  set('octave', 0);
  set('tuning', 'meantone');
  assert.equal(text('off-value'), 'pure');
  set('interval', 'fifth');
  assert.equal(text('off-value'), '5.4 cents narrow');
  byId['to-pure'].click();
  assert.match(text('rate-sentence'), /holds steady/);
  byId['to-tuning'].click();
  assert.equal(text('off-value'), '5.4 cents narrow');
});

test('held notes follow the slider, and any other sound lets them go', () => {
  byId['to-pure'].click();
  byId.stop.click();
  stops = [];
  assert.ok(close(heard(() => byId.hold.click()), [1, 3 / 2]));
  assert.equal(text('hold'), 'Let go');
  assert.equal(stops.length, 0);
  assert.equal(frames.length, 1);
  moved.length = 0;
  set('off', 12);
  assert.ok(Math.abs(moved[1] / moved[0] - 1.5 * 2 ** (12 / 1200)) < 1e-9);
  byId.pure.click();
  assert.equal(text('hold'), 'Hold the notes');
  assert.equal(frames.length, 0);
  byId.stop.click();
  byId.hold.click();
  stops = [];
  released = 0;
  byId.hold.click();
  assert.equal(text('hold'), 'Hold the notes');
  assert.equal(stops.length, 2);
  assert.equal(released, 2);
});

test('the button for both Cs plays them and fills the dial', () => {
  set('stack', 5);
  assert.ok(close(heard(() => byId.both.click()), [1, 3 ** 12 / 2 ** 19]));
  assert.equal(text('stack-value'), '12');
});

test('a new sound and Stop each fade out what was ringing', () => {
  byId.part.value = 'chord';
  byId.stop.click();
  released = 0;
  byId.pure.click();
  assert.equal(released, 0);
  byId.tuned.click();
  assert.equal(released, 3);
  byId.stop.click();
  assert.equal(released, 6);
  byId.stop.click();
  assert.equal(released, 6);
});

test('three full notes together stay below clipping', () => {
  const notes = Array.from({ length: 10 }, (_, i) => 1 / (i + 1)).reduce((a, b) => a + b);
  assert.ok(3 * notes * gains[0].value < 1 && gains[0].value > 0.02);
});

test('the menus change the chord, the part played and the note about the tuning', () => {
  set('tuning', 'pythagorean');
  assert.match(text('tuning-note'), /wolf/);
  set('root', 1);
  assert.match(text('chord-sentence'), /^G major/);
  byId.part.value = 'third';
  assert.ok(close(heard(() => byId.pure.click()), [1, 5 / 4]));
  assert.ok(close(heard(() => byId.tuned.click()), [1, 81 / 64]));
});

test('the pictures follow the slider, and the beat moves with the sound that has been heard', () => {
  set('interval', 'major');
  const [combs, beat] = [byId.combs.drawn, byId.beat.drawn];
  assert.ok(combs.length > 100 && beat.length > 100);
  set('off', 30);
  assert.notEqual(byId.combs.drawn, combs);
  assert.notEqual(byId.beat.drawn, beat);
  audio.currentTime = 10;
  audio.outputLatency = 0.05;
  byId.hold.click();
  const frame = (time) => {
    audio.currentTime = time;
    frames.splice(0).forEach((fn) => fn());
    return byId.beat.drawn;
  };
  // Nothing has left the speakers yet at 10.08.
  const waiting = frame(10.08);
  assert.equal(frame(10.085), waiting);
  const moving = frame(10.11);
  assert.notEqual(moving, waiting);
  assert.notEqual(frame(10.13), moving);
  assert.equal(frames.length, 1);
  byId.hold.click();
});

test('choosing an interval brings its shaded pair to the middle of a narrow screen', () => {
  set('interval', 'minor');
  const pan = byId.combs.parentElement;
  assert.ok(Math.abs(pan.scrollLeft + 160 - 720 * (30 + 840 * 6 / 10.4) / 900) < 1e-6);
});

test('with reduced motion the notes are held and the picture stays put', () => {
  still = true;
  assert.equal(heard(() => byId.hold.click()).length, 2);
  assert.equal(frames.length, 0);
  byId.hold.click();
  still = false;
});

const slider = (k) => byId.gives.children.map((field) => field.children[1]).find((input) => input.id === `give-${k}`);
const runTimers = () => timers.splice(0).forEach((fn) => fn());

test('a key plays its four chords one after another', () => {
  set('tuning', 'equal');
  set('root', 0);
  const first = heard(() => byId['play-key'].click());
  assert.ok(close(first, [1, 2, 2 ** (16 / 12), 2 ** (19 / 12)]));
  assert.equal(Math.max(...levels.slice(-4)), 0.75, 'four notes are turned down');
  // The stack's slider has nothing to do with it.
  set('stack', 7);
  const sizes = [1, 2, 3].map(() => heard(runTimers).length);
  assert.deepEqual(sizes, [4, 4, 4]);
  assert.equal(timers.length, 0);
  byId.hold.click();
  byId['play-far'].click();
  assert.equal(text('hold'), 'Hold the notes');
  assert.equal(byId.root.value, '6');
  assert.match(text('key-sentence'), /^In F♯ the chords are F♯, B and C♯ major\. .* 13\.7 cents/);
  byId.stop.click();
  assert.equal(timers.length, 0);
  // The stand-in shows the 900-wide chart 240 wide.
  byId.keys.dispatch('click', { clientX: (20 + 860 * 4.5 / 12) * 240 / 900, clientY: 20 });
  assert.equal(byId.root.value, '0');
  byId.stop.click();
});

test('moving one fifth makes the tuning one\'s own, moves the last fifth and goes into the address', () => {
  set('tuning', 'pythagorean');
  assert.equal(location.hash, '#pythagorean');
  assert.match(text('last-sentence'), /23\.5 cents narrow\. That is a wolf\.$/);
  assert.equal(byId.gives.children.length, 11);
  const c = slider(0);
  assert.equal(c.value, '0.0');
  assert.equal(c.attributes['aria-valuetext'], 'pure');
  const columns = byId.keys.drawn;
  byId['play-key'].click();
  assert.equal(timers.length, 1);
  c.value = '12';
  c.dispatch('input');
  assert.equal(byId.tuning.value, 'own');
  assert.equal(timers.length, 0, 'the old tuning stops playing');
  assert.notEqual(byId.keys.drawn, columns);
  assert.equal(c.attributes['aria-valuetext'], '12.0 cents narrow');
  assert.equal(byId.gives.children[3].children[0].children[1].textContent, '12.0 cents narrow');
  assert.match(text('last-sentence'), /comes out 11\.5 cents narrow\.$/);
  assert.match(text('tuning-note'), /^Your own\./);
  assert.match(text('chord-sentence'), /^C major: the fifth from C to G is 12\.0 cents narrow/);
  assert.match(location.hash, /^#own=12,0,/);
  set('tuning', 'equal');
  assert.equal(slider(0).value, '2.0');
});

test('an address opens its tuning, and nonsense changes nothing', () => {
  location.hash = `#own=${Array(11).fill(0).join(',')}`;
  onWindow.hashchange();
  assert.equal(byId.tuning.value, 'own');
  assert.match(text('last-sentence'), /wolf/);
  const kept = location.hash;
  location.hash = '#nonsense';
  onWindow.hashchange();
  assert.equal(location.hash, kept);
  assert.equal(byId.tuning.value, 'own');
  assert.match(text('last-sentence'), /wolf/);
});

test('the beats slider reaches as far as a tuning set by hand', () => {
  location.hash = `#own=${Array(11).fill(12).join(',')}`;
  onWindow.hashchange();
  set('interval', 'fifth');
  set('root', 8);
  assert.equal(text('off-value'), '108.5 cents wide');
  assert.equal(byId.off.max, '109');
  set('tuning', 'equal');
  assert.equal(byId.off.max, '50');
});
