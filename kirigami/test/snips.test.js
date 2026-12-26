import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, SPOTS, DESIGNS, snip, simplify, refold } from '../src/snips.js';
import { fresh, snipAlong, replay, canStart, REACH } from '../src/paper.js';
import { folds, open, count, copies } from '../src/sheet.js';
import { pieceArea } from '../src/cut.js';

const ARMS = [4, 5, 6, 8];

test('every ready-made snip takes one scrap from where it says', () => {
  const touching = { A: { A: true, B: false }, B: { A: false, B: true }, rim: { A: false, B: false }, tip: { A: true, B: true } };
  for (const arms of ARMS) {
    for (const spot of Object.keys(SPOTS)) {
      for (const shape of Object.keys(SHAPES)) {
        const { scraps, piece } = snipAlong(fresh(arms), snip({ spot, shape, at: 0.5, size: 60 }, arms));
        assert.equal(scraps.length, 1, `${shape} on ${spot}`);
        assert.deepEqual(folds(scraps[0]), touching[spot], `${shape} on ${spot}`);
        assert.equal(copies(piece, arms), 1);
      }
    }
  }
});

test('the same snip on either fold takes the same amount of paper', () => {
  const [a, b] = ['A', 'B'].map((spot) => snipAlong(fresh(6), snip({ spot, shape: 'heart', at: 0.6, size: 90 }, 6)));
  assert.ok(Math.abs(pieceArea(a.scraps[0]) - pieceArea(b.scraps[0])) < 1e-3);
});

test('the designs hold together with any number of arms, apart from the one that must not', () => {
  for (const arms of ARMS) {
    for (const [key, { cuts }] of Object.entries(DESIGNS)) {
      const { piece } = replay(arms, cuts.map((make) => make(arms)));
      assert.equal(copies(piece, arms), key === 'apart' ? arms : 1, `${key} with ${arms} arms`);
      assert.equal(count(open(piece, arms)).pieces, copies(piece, arms));
    }
  }
});

test('a line that stops just short of an edge still cuts through', () => {
  const short = [{ x: 400, y: REACH - 6 }, { x: 500, y: 90 }, { x: 600, y: 12 }];
  const { scraps } = snipAlong(fresh(6), short);
  assert.equal(scraps.length, 1);
  assert.deepEqual(folds(scraps[0]), { A: true, B: false });
});

test('a line that stops well inside leaves a slit, and the next can start from it', () => {
  const slit = snipAlong(fresh(6), [{ x: 500, y: -5 }, { x: 500, y: 140 }]);
  assert.equal(slit.slit, true);
  assert.equal(slit.scraps.length, 0);
  assert.equal(canStart(fresh(6), { x: 505, y: 120 }), false);
  assert.equal(canStart(slit, { x: 505, y: 120 }), true);
  const done = snipAlong(slit, [{ x: 505, y: 130 }, { x: 620, y: -5 }]);
  assert.equal(done.scraps.length, 1);
  assert.equal(done.slit, false);
});

test('a drawn line keeps its corners and loses the points between them', () => {
  const path = Array.from({ length: 101 }, (_, i) => ({ x: i * 2.02, y: i < 50 ? i : 100 - i }));
  assert.deepEqual(simplify(path), [{ x: 0, y: 0 }, { x: 101, y: 50 }, { x: 202, y: 0 }]);
  assert.equal(simplify([{ x: 1.2, y: 3.4 }]).length, 1);
  assert.equal(simplify([{ x: 1, y: 1 }, { x: 1.1, y: 1.1 }]).length, 1);
});

test('a cut keeps its place between the folds when the packet is folded again', () => {
  // From below the tip up beside the right fold, which keeps a little paper at the tip.
  const beside = [[-31, -16], [62, 7], [1043, 60]].map(([x, y]) => ({ x, y }));
  const touching = (arms, path) => {
    const { piece, scraps } = snipAlong(fresh(arms), path);
    return [folds(piece), scraps.length];
  };
  const before = touching(6, beside);
  for (const arms of ARMS) {
    const there = refold(beside, 6, arms);
    assert.deepEqual(touching(arms, there), before, `${arms} arms`);
    refold(there, arms, 6).forEach((p, i) => assert.ok(Math.hypot(p.x - beside[i].x, p.y - beside[i].y) < 1e-9));
  }
});

test('designs draw in their snips when the wedge gets narrower', () => {
  const scrap = (arms) => pieceArea(snipAlong(fresh(arms), DESIGNS.hearts.cuts[1](arms)).scraps[0]);
  assert.ok(Math.abs(scrap(8) / scrap(6) - 0.5625) < 0.03);
});
