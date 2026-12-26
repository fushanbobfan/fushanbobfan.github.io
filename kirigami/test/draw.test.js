import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PACKET, PAPERS, toPacket, fromPacket, drawPacket, drawSheet } from '../src/draw.js';
import { R, wedgeAngle } from '../src/sheet.js';
import { DESIGNS } from '../src/snips.js';
import { replay } from '../src/paper.js';

test('a point on the screen goes back to the same place on the paper', () => {
  for (const arms of [4, 5, 6, 8]) {
    const back = fromPacket(toPacket({ x: 321, y: 87 }, arms), arms);
    assert.ok(Math.hypot(back.x - 321, back.y - 87) < 1e-9);
  }
});

test('the whole wedge fits the canvas and stands evenly on its tip', () => {
  for (const arms of [4, 5, 6, 8]) {
    const right = toPacket({ x: R, y: 0 }, arms);
    const left = toPacket({ x: R * Math.cos(wedgeAngle(arms)), y: R * Math.sin(wedgeAngle(arms)) }, arms);
    assert.ok(Math.abs(left.x + right.x - PACKET.width) < 1e-9);
    assert.ok(left.x > 0 && right.x < PACKET.width && right.y > 0);
  }
});

test('both pictures are drawn in every paper without a stray number', () => {
  const ctx = new Proxy({}, {
    get: () => (...args) => { for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a)); },
    set: () => true,
  });
  const paper = replay(6, DESIGNS.lace.cuts.map((c) => c(6)));
  for (const look of Object.values(PAPERS)) {
    drawPacket(ctx, paper, look, { showScraps: true, line: [{ x: 1, y: 1 }, { x: 2, y: 2 }], planned: [{ x: 0, y: 0 }, { x: 5, y: 5 }] });
    drawSheet(ctx, paper, look, { showScraps: true });
  }
});

test('every element the page script looks up is on the page', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const [, id] of script.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});
