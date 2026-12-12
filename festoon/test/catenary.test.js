import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catenary, parabola, tensions, supportAngles, largestGap, sag } from '../src/catenary.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

function arcLength(f, x1, x2, n = 20000) {
  let total = 0;
  let px = x1;
  let py = f(x1);
  for (let i = 1; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    const y = f(x);
    total += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return total;
}

test('the catenary passes through both supports and has the chosen length', () => {
  for (const [A, B, L] of [
    [{ x: 0, y: 0 }, { x: 10, y: 0 }, 12],
    [{ x: 0, y: 0 }, { x: 10, y: 3 }, 11],
    [{ x: -2, y: 5 }, { x: 4, y: 1 }, 20],
    [{ x: 0, y: 0 }, { x: 10, y: 0 }, 10.01],
  ]) {
    const cat = catenary(A, B, L);
    close(cat.y(A.x), A.y, 1e-9, 'left support');
    close(cat.y(B.x), B.y, 1e-9, 'right support');
    close(arcLength(cat.y, A.x, B.x), L, 1e-4 * L, 'numerical length');
    close(cat.arc(B.x), L, 1e-9 * L, 'closed-form length');
  }
});

test('a level chain hangs symmetrically with its lowest point in the middle', () => {
  const cat = catenary({ x: 0, y: 0 }, { x: 10, y: 0 }, 12);
  close(cat.x0, 5, 1e-9, 'vertex');
  assert.ok(cat.vertexInside);
  close(cat.y(3), cat.y(7), 1e-9, 'symmetry');
  close(sag(cat), cat.a * (Math.cosh(5 / cat.a) - 1), 1e-9, 'sag formula');
});

test('supports may be given in either order', () => {
  const one = catenary({ x: 0, y: 0 }, { x: 8, y: 2 }, 11);
  const two = catenary({ x: 8, y: 2 }, { x: 0, y: 0 }, 11);
  close(one.a, two.a, 1e-12, 'a');
  close(one.x0, two.x0, 1e-12, 'x0');
});

test('a chain shorter than the gap between supports has no shape', () => {
  assert.equal(catenary({ x: 0, y: 0 }, { x: 3, y: 4 }, 5), null);
  assert.equal(catenary({ x: 0, y: 0 }, { x: 3, y: 4 }, 4), null);
  assert.equal(parabola({ x: 0, y: 0 }, { x: 3, y: 4 }, 4.9), null);
});

test('a steep chain whose lowest point lies beyond the lower support', () => {
  const cat = catenary({ x: 0, y: 0 }, { x: 2, y: 8 }, 8.4);
  assert.equal(cat.vertexInside, false);
  assert.deepEqual(cat.lowest, { x: 0, y: 0 });
  assert.equal(sag(cat), 0);
});

test('the pull is smallest at the lowest point and grows with height', () => {
  const cat = catenary({ x: 0, y: 0 }, { x: 10, y: 2 }, 13);
  const t = tensions(cat);
  close(t.lowest, t.horizontal, 1e-12, 'lowest point carries only the horizontal pull');
  assert.ok(t.right > t.left, 'the higher support pulls harder');
  // The difference in pull between two points is the weight of the chain
  // you could hang over that height: w * (y2 - y1), here as a share of wL.
  close(t.right - t.left, (2 - 0) / 13, 1e-9, 'pull difference equals weight of the height difference');
  // The two supports together hold up the whole chain's weight.
  const ang = supportAngles(cat);
  const rad = Math.PI / 180;
  const up = t.left * Math.sin(ang.left * rad) + t.right * Math.sin(ang.right * rad);
  close(up, 1, 1e-9, 'vertical pulls add to the weight');
  close(t.left * Math.cos(ang.left * rad), t.horizontal, 1e-9, 'left horizontal');
  close(t.right * Math.cos(ang.right * rad), t.horizontal, 1e-9, 'right horizontal');
});

test('a nearly taut chain pulls far harder than its own weight', () => {
  const slack = tensions(catenary({ x: 0, y: 0 }, { x: 10, y: 0 }, 15));
  const taut = tensions(catenary({ x: 0, y: 0 }, { x: 10, y: 0 }, 10.001));
  assert.ok(taut.horizontal > 10, `taut pull ${taut.horizontal}`);
  assert.ok(slack.horizontal < 0.5, `slack pull ${slack.horizontal}`);
});

test('the parabola shares the ends and the length, and hangs differently', () => {
  const A = { x: 0, y: 0 };
  const B = { x: 10, y: 0 };
  const par = parabola(A, B, 16);
  close(par.y(0), 0, 1e-9, 'left');
  close(par.y(10), 0, 1e-9, 'right');
  close(arcLength(par.y, 0, 10), 16, 1e-4 * 16, 'length');
  const cat = catenary(A, B, 16);
  // With the same length the catenary is steeper near the supports and
  // flatter at the bottom, so the parabola's lowest point is deeper.
  assert.ok(sag(par) > sag(cat), `parabola ${sag(par)} catenary ${sag(cat)}`);
});

test('for a shallow chain the parabola and the catenary nearly coincide', () => {
  const A = { x: 0, y: 0 };
  const B = { x: 10, y: 0 };
  const shallow = largestGap(catenary(A, B, 10.2).y, parabola(A, B, 10.2).y, 0, 10);
  const deep = largestGap(catenary(A, B, 20).y, parabola(A, B, 20).y, 0, 10);
  assert.ok(shallow.gap < 0.005, `shallow gap ${shallow.gap}`);
  assert.ok(deep.gap > 0.3, `deep gap ${deep.gap}`);
});
