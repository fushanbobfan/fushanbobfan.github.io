import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cut, area, pieceArea } from '../src/cut.js';
import { wedge, folds, copies, open, count, place, wedgeAngle, layers, R } from '../src/sheet.js';

const polar = (r, turn) => ({ x: r * Math.cos(turn), y: r * Math.sin(turn) });
const total = (loops) => loops.reduce((sum, loop) => sum + area(loop), 0);

// A small repeatable source of random numbers.
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

test('an uncut wedge opens into the whole round sheet', () => {
  for (const arms of [4, 5, 6, 8]) {
    const loops = open(wedge(arms), arms);
    assert.deepEqual(count(loops), { pieces: 1, holes: 0 });
    assert.ok(Math.abs(total(loops) / (Math.PI * R * R) - 1) < 1e-3);
    for (const p of loops[0]) assert.ok(Math.abs(Math.hypot(p.x, p.y) - R) < 1e-6);
  }
});

test('neighbouring layers meet on the fold they share', () => {
  const arms = 6;
  for (let k = 0; k < layers(arms); k++) {
    const point = polar(500, k % 2 ? 0 : wedgeAngle(arms));
    const [here, there] = [place(point, k, arms), place(point, k + 1, arms)];
    assert.ok(Math.hypot(here.x - there.x, here.y - there.y) < 1e-9);
  }
});

test('a notch on one fold opens into one hole per arm', () => {
  const [left, scrap] = cut(wedge(6), [{ x: 400, y: -5 }, { x: 500, y: 90 }, { x: 600, y: -5 }]);
  assert.deepEqual(folds(scrap), { A: true, B: false });
  assert.equal(copies(scrap, 6), 6);
  assert.deepEqual(count(open(left, 6)), { pieces: 1, holes: 6 });
  assert.deepEqual(count(open(scrap, 6)), { pieces: 6, holes: 0 });
});

test('a notch in the rim that keeps off the folds is cut twelve times', () => {
  const [left, scrap] = cut(wedge(6), [polar(1010, 0.2), polar(800, 0.26), polar(1010, 0.32)]);
  assert.equal(copies(scrap, 6), 12);
  assert.deepEqual(count(open(scrap, 6)), { pieces: 12, holes: 0 });
  assert.deepEqual(count(open(left, 6)), { pieces: 1, holes: 0 });
});

test('cutting off the tip makes a single hole in the middle', () => {
  const [left, tip] = cut(wedge(6), [polar(200, -0.05), polar(200, 0.6)]);
  assert.equal(copies(tip, 6), 1);
  assert.deepEqual(count(open(left, 6)), { pieces: 1, holes: 1 });
});

test('cutting a whole fold away leaves six pieces, and both folds twelve', () => {
  const [one] = cut(wedge(6), [polar(1010, 0.08), { x: -9, y: -0.5 }]);
  assert.deepEqual(folds(one), { A: false, B: true });
  assert.deepEqual(count(open(one, 6)), { pieces: 6, holes: 0 });
  const [both] = cut(one, [polar(1010, 0.45), { x: 100, y: 5 }, { x: 60, y: -30 }]);
  assert.deepEqual(folds(both), { A: false, B: false });
  assert.deepEqual(count(open(both, 6)), { pieces: 12, holes: 0 });
});

test('after any run of random cuts no paper is lost and the pieces are as many as the folds say', () => {
  const random = dice(20261225);
  let scraps = 0;
  for (let round = 0; round < 60; round++) {
    const arms = [4, 5, 6, 8][round % 4];
    const angle = wedgeAngle(arms);
    let piece = wedge(arms);
    for (let snip = 0; snip < 8; snip++) {
      const path = [];
      let [r, turn] = [random() * 1100, random() * angle * 1.6 - angle * 0.3];
      for (let i = 0; i < 12; i++) {
        path.push(polar(r, turn));
        r += (random() - 0.5) * 400;
        turn += (random() - 0.5) * angle * 0.9;
      }
      const pieces = cut(piece, path);
      const whole = pieces.reduce((sum, p) => sum + pieceArea(p), 0);
      assert.ok(Math.abs(whole - pieceArea(piece)) < 1, `round ${round}, snip ${snip}: ${whole} of ${pieceArea(piece)}`);
      for (const p of pieces) {
        const loops = open(p, arms);
        assert.equal(count(loops).pieces, copies(p, arms), `round ${round}, snip ${snip}`);
        assert.ok(Math.abs(total(loops) - layers(arms) * pieceArea(p)) < 1);
      }
      scraps += pieces.length - 1;
      [piece] = pieces;
    }
  }
  assert.ok(scraps > 300);
});
