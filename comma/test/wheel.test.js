import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawDial, drawWheel, pickWheel, tint, signed, dialAngle, SIZE, WHEEL } from '../src/wheel.js';
import { TUNINGS, NAMES, chordErrors } from '../src/tuning.js';

// Records the text written, with where it lands.
function recorder() {
  const words = [];
  const ctx = new Proxy({}, {
    get: (_, key) => (key === 'fillText' ? (s, x, y) => words.push({ s, x, y }) : () => {}),
    set: () => true,
  });
  return { ctx, words };
}

test('the dial runs clockwise from the top', () => {
  assert.equal(dialAngle(0), -Math.PI / 2);
  assert.ok(Math.abs(dialAngle(300)) < 1e-12);
});

test('the dial names twelve keys, all on the canvas', () => {
  const { ctx, words } = recorder();
  drawDial(ctx, 12);
  assert.equal(words.length, 12);
  for (const { x, y } of words) assert.ok(Math.min(x, y) > 15 && Math.max(x, y) < SIZE - 15);
});

test('the wheel writes each fifth and each third once', () => {
  const { ctx, words } = recorder();
  drawWheel(ctx, TUNINGS.meantone.narrow, 0);
  const said = words.map((w) => w.s);
  assert.equal(said.filter((s) => s === '−5.4').length, 11);
  assert.equal(said.filter((s) => s === '+35.7').length, 1);
  assert.equal(said.filter((s) => s === 'pure').length, 8);
  assert.equal(said.filter((s) => s === '+41.1').length, 4);
});

test('each number on the wheel sits on what it measures', () => {
  const { ctx, words } = recorder();
  const { narrow } = TUNINGS.werckmeister;
  drawWheel(ctx, narrow, 0);
  const numbers = words.filter((w) => /pure|^[+−]/.test(w.s));
  assert.equal(numbers.length, 24);
  for (const { s, x, y } of numbers) {
    const { part, k } = pickWheel(x, y);
    const errors = chordErrors(narrow, k);
    assert.equal(s, signed(part === 'fifth' ? errors.fifth : errors.major), `${part} ${k}`);
  }
  for (const [k, name] of NAMES.entries()) {
    const { x, y } = words.find((w) => w.s === name);
    assert.deepEqual(pickWheel(x, y), { part: 'chord', k });
  }
});

test('the gap is shaded once the stack is full, and the chosen chord is ringed', () => {
  const calls = (draw) => {
    const made = [];
    draw(new Proxy({}, { get: (_, key) => () => made.push(key), set: () => true }));
    return made.filter((key) => key === 'closePath' || key === 'stroke').length;
  };
  const dial = (count) => calls((ctx) => drawDial(ctx, count));
  assert.equal(dial(12), dial(11) + 1);
  const wheel = (chosen) => calls((ctx) => drawWheel(ctx, TUNINGS.equal.narrow, chosen));
  assert.equal(wheel(4), wheel(null) + 1);
});

test('pointing at the wheel finds chords and fifths', () => {
  const c = SIZE / 2;
  assert.deepEqual(pickWheel(c, c - WHEEL.nodes), { part: 'chord', k: 0 });
  assert.deepEqual(pickWheel(c + WHEEL.nodes, c), { part: 'chord', k: 3 });
  assert.deepEqual(pickWheel(c - WHEEL.nodes, c), { part: 'chord', k: 9 });
  assert.deepEqual(pickWheel(c + 5, c - 200), { part: 'fifth', k: 0 });
  assert.deepEqual(pickWheel(c - 5, c - 200), { part: 'fifth', k: 11 });
  assert.equal(pickWheel(c, c), null);
  assert.equal(pickWheel(1, 1), null);
});

test('neighbouring chords do not touch, and stay clear of the fifths', () => {
  assert.ok(2 * WHEEL.nodes * Math.sin(Math.PI / 12) > 2 * WHEEL.node + 3);
  assert.ok(WHEEL.nodes + WHEEL.node < WHEEL.inner);
  assert.ok(WHEEL.outer < SIZE / 2);
});

// WCAG contrast of the label on its own colour.
test('labels stay readable on every tint', () => {
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (let e = 0; e <= 60; e += 0.5) {
    const { fill, ink } = tint(e);
    const back = lum(fill.match(/\d+/g).map(Number));
    const front = lum([1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)));
    const ratio = (Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05);
    assert.ok(ratio >= 4.5, `${e} cents: ${ratio.toFixed(2)}`);
  }
});

test('errors are written with a sign, and tiny ones count as pure', () => {
  assert.equal(signed(-1.955), '−2.0');
  assert.equal(signed(21.506), '+21.5');
  assert.equal(signed(1e-9), 'pure');
});
