import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOURS, DENSE, PAPER, SHEET, drawLying, drawPath, drawSheet, lyingSheet } from '../src/draw.js';
import { smear } from '../src/optics.js';
import { corners, lay } from '../src/slant.js';

function recorder() {
  const seen = { polygons: [], boxes: [], arcs: [] };
  let points = [];
  const ctx = {
    beginPath: () => { points = []; },
    moveTo: (x, y) => points.push([x, y]),
    lineTo: (x, y) => points.push([x, y]),
    closePath() {},
    stroke() {},
    fill: () => points.length && seen.polygons.push({ points, fill: ctx.fillStyle }),
    fillRect: (x, y, w, h) => seen.boxes.push({ x, y, w, h, fill: ctx.fillStyle }),
    arc: (x, y, r) => seen.arcs.push([x, y, r]),
  };
  return { ctx, seen };
}
const near = (a, b, within = 1e-6) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

test('a corner of a shape is drawn where its light comes from', () => {
  const { ctx, seen } = recorder();
  drawSheet(ctx, [{ points: [[0.2, 0.3], [0.8, 0.3], [0.5, 1]], colour: 'red', fill: true }], 3);
  assert.deepEqual(seen.boxes[0], { x: 0, y: 0, w: 1080, h: 760, fill: PAPER });
  const { x, y } = smear(0.2, 0.3, 3);
  const [px, py] = seen.polygons[0].points[0];
  near(px / DENSE + SHEET.left, x);
  near(SHEET.far - py / DENSE, y);
  assert.ok(seen.polygons[0].points.length > 100);
});

test('the paper on the desk fits its sheet, unless it is cut away', () => {
  for (const high of [18, 30, 45]) {
    const sheet = lyingSheet(high);
    const { ctx, seen } = recorder();
    drawLying(ctx, [], high, sheet, false, COLOURS.light);
    const [paper] = seen.polygons;
    assert.equal(paper.fill, PAPER);
    paper.points.forEach(([x, y], i) => {
      assert.ok(x > 0 && x < sheet.width && y > 0 && y < sheet.height);
      near(sheet.left + x / sheet.dense, corners(high)[i][0]);
      near(sheet.far - y / sheet.dense, corners(high)[i][1]);
    });
    assert.ok(sheet.width * sheet.height < 2e6);
    const bare = recorder();
    drawLying(bare.ctx, [], high, sheet, true, COLOURS.light);
    assert.equal(bare.seen.polygons.length, 0);
  }
});

test('what is drawn on the left lies on the left', () => {
  const sheet = lyingSheet(25);
  const { ctx, seen } = recorder();
  drawLying(ctx, [{ points: [[0.1, 0.5], [0.2, 0.5], [0.1, 0.6]], colour: 'red', fill: true }], 25, sheet, true, COLOURS.light);
  const [x, y] = seen.polygons[0].points[0];
  const [lx, ly] = lay(0.1, 0.5, 25);
  assert.ok(lx < 0);
  near(sheet.left + x / sheet.dense, lx);
  near(sheet.far - y / sheet.dense, ly);
});

test('planks cover the sheet from side to side without gaps', () => {
  const { ctx, seen } = recorder();
  const sheet = lyingSheet(18);
  drawLying(ctx, [], 18, sheet, true, COLOURS.light);
  let x = 0;
  for (const box of seen.boxes) {
    near(box.x, x);
    x = box.x + box.w;
  }
  assert.ok(x >= sheet.width - 1);
  assert.ok(seen.boxes.length >= 3);
  seen.boxes.slice(1).forEach((box, i) => assert.notEqual(box.fill, seen.boxes[i].fill));
});

test('the path starts on the marked spot', () => {
  const { ctx, seen } = recorder();
  drawPath(ctx, [0.3, 0.8], 3, COLOURS.light);
  const { x, y } = smear(0.3, 0.8, 3);
  near(seen.arcs[1][0], (x - SHEET.left) * DENSE);
  near(seen.arcs[1][1], (SHEET.far - y) * DENSE);
});
