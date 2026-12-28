import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromHash, toHash } from '../src/link.js';
import { PILES } from '../src/pile.js';
import { carry } from '../src/balance.js';

test('piles on a knife edge come back from their link and still stand', () => {
  for (const { bricks } of Object.values(PILES)) {
    const back = fromHash(toHash(bricks));
    assert.equal(back.length, bricks.length);
    back.forEach(({ x, row }, i) => assert.ok(row === bricks[i].row && Math.abs(x - bricks[i].x) < 1e-8));
    assert.equal(carry(back).stands, carry(bricks).stands);
  }
  assert.ok(toHash(PILES.diamond.bricks).length < 140);
});

test('addresses without a proper pile are turned away', () => {
  const at = (x, row) => toHash([{ x, row }]).slice(6);
  for (const hash of ['', '#', '#pile=', '#pile=0', '#pile=zz', '#pile=0-5', '#pile=0zzzzzz', `#pile=${at(-1, 9)}`,
    `#pile=${at(-1, 2)}`, `#pile=${at(-1, 0)}.${at(-0.5, 0)}`, `#pile=${Array.from({ length: 17 }, (_, i) => at(-2, i % 8)).join('.')}`]) {
    assert.equal(fromHash(hash), null, hash);
  }
});
