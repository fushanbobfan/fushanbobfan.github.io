import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catenary, parabola } from '../src/catenary.js';
import { summarize, shapeSentence, pullSentence, settleSentence, formatLength, formatTimes, angleText, archSentence, bridgeSentence, formatShare } from '../src/readout.js';

const A = { x: 0, y: 0 };
const B = { x: 10, y: 0 };
const summary = (L, b = B) => summarize(catenary(A, b, L), parabola(A, b, L));

test('lengths read in the unit that suits them', () => {
  assert.equal(formatLength(12.345), '12.3 m');
  assert.equal(formatLength(2.5), '2.50 m');
  assert.equal(formatLength(0.48), '48 cm');
  assert.equal(formatLength(0.048), '4.8 cm');
  assert.equal(formatLength(0.0028), '2.8 mm');
  assert.equal(formatLength(0.00072), '0.72 mm');
  assert.equal(formatTimes(0.389), '0.39 ×');
  assert.equal(formatTimes(12.34), '12.3 ×');
  assert.equal(formatTimes(250), '250 ×');
});

test('the summary of a level chain', () => {
  const s = summary(12);
  assert.equal(s.span, 10);
  assert.equal(s.rise, 0);
  assert.ok(Math.abs(s.slack - 0.2) < 1e-12);
  assert.ok(Math.abs(s.left - s.right) < 1e-12);
  assert.ok(Math.abs(s.angleLeft - s.angleRight) < 1e-9);
  assert.ok(s.paraSag > s.sag);
});

test('the shape sentence moves from "too little to see" to a plain difference', () => {
  assert.match(shapeSentence(summary(10.2)), /too little to see/);
  assert.match(shapeSentence(summary(12)), /close, but not the same curve/);
  assert.match(shapeSentence(summary(20)), /flatter at the bottom and steeper at the sides/);
});

test('the pull sentence matches how tight the chain is', () => {
  assert.match(pullSentence(summary(10.05)), /halve the sag and the pull roughly doubles/);
  assert.match(pullSentence(summary(12)), /the same horizontal pull at every link/);
  assert.match(pullSentence(summary(30)), /mostly downward/);
});

test('halving a shallow sag roughly doubles the pull', () => {
  // Find two lengths whose sags differ by a factor of two.
  const sagOf = (L) => summary(L).sag;
  const solve = (target) => {
    let lo = 10.0001;
    let hi = 11;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (sagOf(mid) < target) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const deep = summary(solve(0.4)).horizontal;
  const shallow = summary(solve(0.2)).horizontal;
  assert.ok(Math.abs(shallow / deep - 2) < 0.05, `${shallow / deep}`);
});

test('the settle sentence says whether the chain still moves', () => {
  assert.match(settleSentence(0.3, 1), /still moving.*30 cm/);
  assert.match(settleSentence(0.0021, 0.001), /at rest, every joint within 2.1 mm/);
});

test('a chain that rises from its lower post is not said to pull it down', () => {
  const s = summary(6.5, { x: 2, y: 6 });
  assert.ok(s.angleLeft < 0, 'the chain leaves the lower post upwards');
  assert.doesNotMatch(pullSentence(s), /mostly downward/);
  assert.match(angleText(s.angleLeft), /above level/);
  assert.match(angleText(s.angleRight), /below level/);
  assert.equal(angleText(0.2), 'leaving the post level');
});

test('the arch verdict follows the margin of its best line of thrust', () => {
  const base = { shape: 'semicircle', minimum: 0.537, span: 10 };
  assert.match(archSentence({ ...base, margin: 0.4 }), /middle third/);
  assert.match(archSentence({ ...base, margin: 0.1 }), /middle 80% of the ring/);
  assert.match(archSentence({ ...base, margin: 0.001 }), /only just/);
  assert.match(archSentence({ ...base, margin: -0.17 }), /^This arch falls.*17% of the ring's thickness outside/);
  assert.match(archSentence({ ...base, margin: -0.17 }), /thinnest ring of this shape that stands is 54 cm, 5% of the span/);
  assert.match(archSentence({ ...base, shape: 'catenary', minimum: 0, margin: 0.49 }), /stands even at 1.0 mm/);
  assert.match(archSentence({ ...base, minimum: null, margin: -1 }), /Even a ring 60%/);
  assert.match(archSentence({ ...base, margin: -Infinity }), /every one runs far outside it/);
  assert.doesNotMatch(archSentence({ ...base, margin: -Infinity }), /Infinity/);
  assert.equal(formatShare(0.0004), 'under 0.1%');
  assert.equal(formatShare(0.0054), '0.5%');
  assert.equal(formatShare(0.054), '5%');
});

test('the bridge sentence names the nearer curve', () => {
  assert.match(bridgeSentence({ q: 0, toCatenary: 0, toParabola: 1.47 }), /catenary, up to 1.47 m from the parabola/);
  assert.match(bridgeSentence({ q: 1, toCatenary: 1.47, toParabola: 0 }), /exactly a parabola/);
  assert.match(bridgeSentence({ q: 0.5, toCatenary: 0.8, toParabola: 0.67 }), /50% of the weight.*closer to the parabola/);
  assert.match(bridgeSentence({ q: 0.2, toCatenary: 0.3, toParabola: 1.1 }), /closer to the catenary/);
});
