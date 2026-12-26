import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PACKET, PAPERS, toPacket, fromPacket, drawPacket, drawSheet, drawFan } from '../src/draw.js';
import { R, wedgeAngle } from '../src/sheet.js';
import { DESIGNS } from '../src/snips.js';
import { fresh, replay, snipAlong } from '../src/paper.js';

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
    drawSheet(ctx, paper, look, { showScraps: true, line: [{ x: 1, y: 1 }, { x: 2, y: 2 }], spot: { x: 300, y: 40 } });
    for (const share of [0, 0.4, 0.99]) drawFan(ctx, paper, look, share, { x: 300, y: 40 });
  }
});

test('every element the page script looks up is on the page', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const [, id] of script.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

// Writes down every shape filled and every line stroked.
function pen() {
  const done = { fills: [], strokes: [] };
  let path = [];
  const ctx = {
    beginPath: () => { path = []; },
    moveTo: (x, y) => path.push([[x, y]]),
    lineTo: (x, y) => path.at(-1).push([x, y]),
    fill: (rule) => done.fills.push({ path, rule, color: ctx.fillStyle }),
    stroke: () => done.strokes.push({ path, color: ctx.strokeStyle }),
  };
  return [new Proxy(ctx, { get: (t, key) => t[key] ?? (() => {}) }), done];
}

test('the opened sheet has its first arm up, its holes open and its slits on every layer', () => {
  const look = PAPERS.red;
  const notched = snipAlong(fresh(5), [[400, -5], [500, 60], [600, -5]].map(([x, y]) => ({ x, y })));
  const slit = snipAlong(notched, [{ x: 200, y: -5 }, { x: 200, y: 60 }]);
  const [ctx, { fills, strokes }] = pen();
  drawSheet(ctx, slit, look, { showScraps: false });
  const { path, rule } = fills.find((fill) => fill.color === look.paper);
  assert.equal(rule, 'evenodd');
  assert.equal(path.length, 6);
  const middles = path.filter((loop) => loop.length < 10).map((loop) => [0, 1].map((i) => loop.reduce((sum, p) => sum + p[i], 0) / loop.length));
  assert.equal(middles.length, 5);
  assert.ok(middles.some(([x, y]) => Math.abs(x - 300) < 1 && Math.abs(y - (300 - 500 * 0.282)) < 1), 'a hole straight above the middle');
  assert.equal(strokes.length, 10);
});
