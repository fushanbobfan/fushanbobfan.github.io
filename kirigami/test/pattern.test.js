import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetSvg, patternSvg, steps, ACROSS } from '../src/pattern.js';
import { ARMS } from '../src/link.js';
import { PAPERS } from '../src/draw.js';
import { DESIGNS } from '../src/snips.js';
import { fresh, replay, snipAlong } from '../src/paper.js';
import { open, layers, wedgeAngle, R } from '../src/sheet.js';

const paths = (svg) => [...svg.matchAll(/ d="([^"]*)"/g)].map((m) => m[1]);
const angles = (d) => [...d.matchAll(/L(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => {
  // Clockwise or not does not matter here, only the line's direction from "up".
  const turn = Math.atan2(-Number(x), -Number(y));
  return Math.round((turn < -1e-6 ? turn + 2 * Math.PI : turn) / 1e-3) + 0;
});

test('the saved sheet is true to size and has every outline', () => {
  const paper = replay(6, DESIGNS.lace.cuts.map((c) => c(6)));
  const svg = sheetSvg(paper, PAPERS.gold);
  assert.equal(paths(svg)[0].split('M').length - 1, open(paper.piece, 6).length);
  const [, mm, box] = svg.match(/width="([\d.]+)mm".*viewBox="\S+ \S+ (\d+)/);
  assert.ok(Math.abs((mm / box) * 2 * R - ACROSS) < 0.1);
  assert.ok(!/NaN|undefined/.test(svg));
});

test('the pattern has one crease between each two layers, the first straight across', () => {
  for (const arms of ARMS) {
    const [, , , fine, heavy] = paths(patternSvg(fresh(arms)));
    const step = wedgeAngle(arms) / 1e-3;
    const all = [...angles(fine), ...angles(heavy)].sort((a, b) => a - b);
    assert.equal(all.length, layers(arms));
    all.forEach((a, k) => assert.ok(Math.abs(a - k * step) <= 1, `crease ${k} of ${arms} arms`));
    assert.deepEqual(angles(heavy), [0, Math.round(Math.PI / 1e-3)]);
  }
});

test('slits are on the pattern and on the saved sheet, once for each layer', () => {
  const slit = snipAlong(fresh(5), [{ x: 500, y: -5 }, { x: 500, y: 140 }]);
  assert.equal(paths(sheetSvg(slit, PAPERS.white))[1].split('M').length - 1, 10);
  assert.equal(paths(patternSvg(slit))[5].split('M').length - 1, 1);
});

// Fold the printed half circle as the steps say. The packet is a list of faces, front
// to back: each slice shows its print (1) or its bare back (-1) to whoever holds it.
const flip = (stack) => stack.toReversed().map(([slice, face]) => [slice, -face]);

test('folding by the steps leaves every slice in the packet and the pattern outside', () => {
  // Slices 0 (the pattern) to arms - 1 in front, printed side out, and the rest behind.
  const half = (arms) => Array.from({ length: arms }, (_, k) => [[k, 1], [2 * arms - 1 - k, -1]]);
  const behind = (row, n) => {
    // Turn the first n columns behind the next n.
    const [moved, kept] = [row.slice(0, n), row.slice(n)];
    return kept.map((stack, i) => (i < n ? [...stack, ...flip(moved[n - 1 - i])] : stack));
  };
  const before = (row, n) => {
    const [kept, moved] = [row.slice(0, -n), row.slice(-n)];
    const at = kept.length - n;
    return kept.map((stack, i) => (i >= at ? [...flip(moved[n - 1 - (i - at)]), ...stack] : stack));
  };
  const halve = (row) => behind(row, row.length / 2);
  const folding = {
    // Halving with the pattern outside: its half goes behind, then the packet is turned over.
    4: (row) => halve(turn(halve(row))),
    5: (row) => {
      let packet = behind(row, 1);
      for (let front = true; packet.length > 1; front = !front) packet = front ? pleat(packet) : behind(packet, 1);
      return packet;
    },
    6: (row) => halve(turn(before(behind(row, 2), 2))),
    8: (row) => halve(turn(halve(turn(halve(row))))),
  };
  function turn(row) {
    return row.map(flip).reverse();
  }
  // Bring the first column over the front of the next.
  function pleat(row) {
    const [first, next, ...rest] = row;
    return [[...flip(first), ...next], ...rest];
  }
  for (const arms of ARMS) {
    const row = folding[arms](half(arms));
    assert.equal(row.length, 1, `${arms} arms end as one slice wide`);
    const [stack] = row;
    assert.equal(stack.length, layers(arms));
    assert.equal(new Set(stack.map(([slice]) => slice)).size, layers(arms));
    const seen = [stack[0], flip(stack)[0]];
    assert.ok(seen.some(([slice, face]) => slice === 0 && face === 1), `${arms} arms: pattern outside`);
  }
});

test('the steps say which way to hold the paper where it matters', () => {
  assert.match(steps(5).join(' '), /pattern facing you and pleat.*five.*behind first/);
  assert.match(steps(6).join(' '), /pattern facing you and fold it into thirds.*behind.*over the front/);
  for (const [arms, halves] of [[4, 3], [5, 1], [6, 2], [8, 4]]) {
    assert.equal(steps(arms).filter((step) => /in half/.test(step)).length, halves);
  }
});
