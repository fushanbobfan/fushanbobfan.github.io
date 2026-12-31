import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TURN, evenTurns } from '../src/shape.js';
import { shuffle } from '../src/own.js';
import { KINDS, fromHash, toHash } from '../src/link.js';

test('every kind of shape comes back from its link', () => {
  for (const kind of KINDS.filter((name) => name !== 'own')) {
    assert.deepEqual(fromHash(toHash({ kind, round: 0 })), { kind, round: 0 });
  }
  assert.deepEqual(fromHash(toHash({ kind: '7', round: 35 })), { kind: '7', round: 35 });
});

test('a shape of your own comes back corner by corner', () => {
  for (const corners of [5, 7, 9]) {
    for (const lean of [-7, 0, 2]) {
      const turns = shuffle(evenTurns(corners), () => 0.7).map((turn) => turn + lean);
      const back = fromHash(toHash({ kind: 'own', round: 10, turns }));
      assert.equal(back.round, 10);
      assert.equal(back.turns.length, corners);
      turns.forEach((turn, i) => {
        const off = turn - back.turns[i];
        assert.ok(Math.abs(off - TURN * Math.round(off / TURN)) < 1e-4, `${off}`);
      });
    }
  }
});

test('a broken link is turned down', () => {
  for (const hash of ['', '#', '#shape=4', '#shape=5&round=101', '#shape=5&round=-1', '#shape=own', '#shape=own&turns=1.2.3',
    '#shape=own&turns=a.b', '#shape=own&turns=zzzzzz.zzzzzz.zzzzzz', '#shape=own&turns=%00.1.2']) {
    assert.equal(fromHash(hash), null, hash);
  }
});
