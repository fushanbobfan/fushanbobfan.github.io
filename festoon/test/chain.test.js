import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catenary } from '../src/catenary.js';
import { createChain, settle, compare, step, setLength, shake } from '../src/chain.js';

const A = { x: 0, y: 0 };

test('the chain starts with its ends on the supports and the right length', () => {
  const B = { x: 10, y: 3 };
  const chain = createChain(A, B, 14, 30);
  assert.equal(chain.x[0], 0);
  assert.equal(chain.y[0], 0);
  assert.ok(Math.abs(chain.x[30] - 10) < 1e-9 && Math.abs(chain.y[30] - 3) < 1e-9);
  // Joints are spaced evenly along the V, so only the link across its
  // corner comes out short; the links fix that once the chain moves.
  for (let i = 0; i < 30; i++) {
    const d = Math.hypot(chain.x[i + 1] - chain.x[i], chain.y[i + 1] - chain.y[i]);
    assert.ok(d <= chain.rest + 1e-9, `link ${i} is ${d}`);
  }
  const { total } = compare(chain, () => 0);
  assert.ok(total > 14 - chain.rest && total <= 14 + 1e-9, `length ${total}`);
});

test('a hanging chain settles onto the catenary of the same length', () => {
  for (const [B, L, n] of [
    [{ x: 10, y: 0 }, 12, 40],
    [{ x: 10, y: 0 }, 20, 60],
    [{ x: 10, y: 3 }, 11, 40],
  ]) {
    const chain = createChain(A, B, L, n);
    settle(chain, A, B);
    const { worst, total } = compare(chain, catenary(A, B, L).y);
    assert.ok(worst < 0.01 * 10, `L=${L}: joints ${worst} m from the catenary`);
    assert.ok(Math.abs(total - L) < 1e-5 * L, `L=${L}: links add up to ${total}`);
  }
});

test('the settled chain is symmetric between level supports', () => {
  const B = { x: 8, y: 0 };
  const chain = createChain(A, B, 11, 30);
  settle(chain, A, B);
  for (let i = 0; i <= 30; i++) {
    assert.ok(Math.abs(chain.y[i] - chain.y[30 - i]) < 0.01, `joint ${i}`);
    assert.ok(Math.abs(chain.x[i] + chain.x[30 - i] - 8) < 0.01, `joint ${i} x`);
  }
});

test('lengthening the chain lets it sag further', () => {
  const B = { x: 10, y: 0 };
  const chain = createChain(A, B, 12, 30);
  settle(chain, A, B);
  const before = Math.min(...chain.y);
  setLength(chain, 16);
  settle(chain, A, B);
  const after = Math.min(...chain.y);
  assert.ok(after < before - 1, `${before} -> ${after}`);
  assert.ok(compare(chain, catenary(A, B, 16).y).worst < 0.1);
});

test('moving a support drags the chain to the new catenary', () => {
  const chain = createChain(A, { x: 10, y: 0 }, 13, 30);
  settle(chain, A, { x: 10, y: 0 });
  const B = { x: 7, y: 4 };
  settle(chain, A, B);
  assert.equal(chain.x[30], 7);
  assert.equal(chain.y[30], 4);
  assert.ok(compare(chain, catenary(A, B, 13).y).worst < 0.1);
});

test('a shaken chain swings and comes back to rest', () => {
  const B = { x: 10, y: 0 };
  const chain = createChain(A, B, 12, 30);
  settle(chain, A, B);
  let seed = 1;
  shake(chain, 0.05, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
  step(chain, A, B, 1 / 60);
  assert.ok(compare(chain, catenary(A, B, 12).y).worst > 0.01, 'the shake moved it');
  settle(chain, A, B);
  assert.ok(compare(chain, catenary(A, B, 12).y).worst < 0.1, 'and it settled back');
});

test('a nearly taut chain still reaches the catenary and keeps its length', () => {
  for (const n of [40, 80]) {
    const B = { x: 5, y: 0 };
    const chain = createChain(A, B, 5.01, n);
    settle(chain, A, B, { maxSteps: 1200 });
    const { worst, total } = compare(chain, catenary(A, B, 5.01).y);
    assert.ok(worst < 0.002, `${n} links: ${worst} m from a catenary that sags ${-catenary(A, B, 5.01).lowest.y} m`);
    assert.ok(Math.abs(total - 5.01) < 1e-5, `${n} links add up to ${total}`);
  }
});
