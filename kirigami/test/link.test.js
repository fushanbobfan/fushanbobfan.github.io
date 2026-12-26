import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toHash, fromHash, settle, ARMS } from '../src/link.js';
import { replay } from '../src/paper.js';
import { open, count } from '../src/sheet.js';
import { DESIGNS, SHAPES, SPOTS, snip } from '../src/snips.js';

test('hand-made cuts come back from the address exactly', () => {
  for (const arms of ARMS) {
    const cuts = Object.keys(SPOTS).flatMap((spot, i) => Object.keys(SHAPES)
      .map((shape, j) => settle(snip({ spot, shape, at: 0.2 + 0.1 * j, size: 30 + 10 * i }, arms))));
    const found = fromHash(toHash({ arms, paper: 'white', design: null, cuts }));
    assert.deepEqual(found, { arms, paper: 'white', design: null, cuts });
    assert.deepEqual(replay(arms, found.cuts).piece, replay(arms, cuts).piece);
  }
});

test('designs travel by name, and a blank sheet by its folds', () => {
  for (const design of Object.keys(DESIGNS)) {
    assert.deepEqual(fromHash(toHash({ arms: 5, paper: 'gold', design, cuts: [] })), { arms: 5, paper: 'gold', design, cuts: [] });
  }
  assert.deepEqual(fromHash('#arms=6&paper=red'), { arms: 6, paper: 'red', design: null, cuts: [] });
});

test('anything else in the address is turned away', () => {
  for (const hash of ['', '#', '#arms=7', '#arms=6&paper=toString', '#arms=6&design=constructor', '#arms=6&cuts=', '#arms=6&cuts=1.2',
    '#arms=6&cuts=1.2.3', '#arms=6&cuts=1.2.x!.4', '#arms=6&cuts=zzzz.1.2.3', `#arms=6&cuts=${Array(201).fill('1.1.2.2').join('_')}`]) {
    assert.equal(fromHash(hash), null, hash);
  }
});

test('keeping to tenths does not change a design, and one more snip travels too', () => {
  for (const arms of ARMS) {
    for (const [key, design] of Object.entries(DESIGNS)) {
      const raw = design.cuts.map((make) => make(arms));
      const cuts = raw.map(settle);
      assert.deepEqual(count(open(replay(arms, cuts).piece, arms)), count(open(replay(arms, raw).piece, arms)), `${key}, ${arms} arms`);
      cuts.push(settle(snip({ spot: 'B', shape: 'heart', at: 0.61, size: 70 }, arms)));
      assert.deepEqual(fromHash(toHash({ arms, paper: 'red', design: null, cuts }))?.cuts, cuts);
    }
  }
});

test('a scribble that would hold up the page is turned away quickly', () => {
  const zigzag = Array.from({ length: 400 }, (_, i) => ({ x: 300 + ((i * 7) % 400), y: i % 2 ? 160 : -20 + (i % 13) }));
  const began = performance.now();
  assert.equal(fromHash(toHash({ arms: 6, paper: 'red', design: null, cuts: [settle(zigzag)] })), null);
  assert.ok(performance.now() - began < 1000);
});
