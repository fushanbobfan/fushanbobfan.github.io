import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetSvg, patternSvg, steps, ACROSS } from '../src/pattern.js';
import { ARMS } from '../src/link.js';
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
  const svg = sheetSvg(paper, '#123456');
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
  assert.equal(paths(sheetSvg(slit, 'red'))[1].split('M').length - 1, 10);
  assert.equal(paths(patternSvg(slit))[5].split('M').length - 1, 1);
});

test('the folding steps make as many layers as the sheet needs', () => {
  for (const arms of ARMS) {
    const made = steps(arms).reduce((n, step) => n * (/in half/.test(step) ? 2 : /thirds/.test(step) ? 3 : /five/.test(step) ? 5 : 1), 1);
    assert.equal(made, layers(arms));
  }
});
