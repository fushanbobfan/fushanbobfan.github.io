import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evenShape, evenTurns, outline, regular, square } from '../src/shape.js';
import { COLOURS, COVER, DRILL, EDIT, ROLL, bar, drawCover, drawDrill, drawOwn, drawRoll, offEdit, onEdit, passes } from '../src/draw.js';
import { roll } from '../src/roll.js';
import { shuffle, star } from '../src/own.js';
import { HOLE } from '../src/cover.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const uneven = shuffle(evenTurns(5), () => 0.8);
const shapes = [evenShape(uneven, 0.1), regular(3), regular(5), regular(9, 0.2), regular(3, 0.5), square()];

// Notes every place the drawing goes to, and fails on a missing colour or number.
function notebook() {
  const spots = [];
  const boxes = [];
  const ctx = new Proxy({}, {
    get: (_, name) => (...args) => {
      for (const arg of args.flat()) assert.ok(Number.isFinite(arg), `${String(name)}(${args})`);
      if (name === 'moveTo' || name === 'lineTo') spots.push(args);
      if (name === 'fillRect') boxes.push(args);
      if (name === 'fillRect' && args[2] < ROLL.width) spots.push([args[0], args[1]], [args[0] + args[2], args[1] + args[3]]);
    },
    set: (_, name, value) => {
      assert.notEqual(value, undefined, String(name));
      return true;
    },
  });
  return { ctx, spots, boxes };
}
const within = (spots, { width, height }) => spots.forEach(([x, y]) => assert.ok(x >= 0 && x <= width + 3 && y >= 0 && y <= height + 3, `${x}, ${y}`));

test('the cover and its hole stay in the picture', () => {
  for (const shape of shapes) {
    for (let i = 0; i < 36; i += 1) {
      const { ctx, spots } = notebook();
      drawCover(ctx, shape, { stood: i / 5, way: i / 11 }, COLOURS.light);
      within(spots, COVER);
    }
  }
});

test('the rollers and the plank stay in the picture', () => {
  for (const shape of shapes) {
    for (let i = -12; i <= 12; i += 1) {
      const { ctx, spots } = notebook();
      drawRoll(ctx, shape, (i * Math.PI) / 24, COLOURS.dark);
      within(spots, ROLL);
    }
  }
});

test('the upright lines touch the cover as it stands', () => {
  for (const shape of shapes) {
    for (let i = 0; i < 40; i += 1) {
      const { ctx, spots } = notebook();
      drawCover(ctx, shape, { stood: i / 6, way: 0 }, COLOURS.light);
      const upright = spots.filter(([, y]) => y === 16).map(([x]) => x);
      const face = spots.filter(([x, y]) => x > 560 && y !== 16 && y !== 404 && y !== 396).map(([x]) => x);
      near(upright[0], Math.min(...face), 0.1);
      near(upright[1], Math.max(...face), 0.1);
    }
  }
});

test('the plank lies on the rollers, as far along as they have carried it', () => {
  for (const shape of shapes) {
    for (const turned of [-1.4, 0, 0.6]) {
      const { ctx, boxes } = notebook();
      drawRoll(ctx, shape, turned, COLOURS.light);
      const { top, plank } = roll(shape, turned);
      const [x, y, wide, high] = boxes.find((box) => box[2] === ROLL.plank);
      near(x + wide / 2, ROLL.width / 2 + plank * ROLL.scale);
      near(y + high, ROLL.ground - top * ROLL.scale);
    }
  }
});

test('the bar is cut where the edge of the hole is', () => {
  for (const shape of shapes) {
    for (let way = 0; way < 3.1; way += 0.1) {
      const points = outline(shape, 0.002).map(([x, y]) => [COVER.hole.x + x * HOLE * COVER.hole.scale, COVER.hole.y - y * HOLE * COVER.hole.scale]);
      for (const [x, y] of bar(shape, 0, way).cuts) {
        const gap = Math.min(...points.map(([ax, ay], i) => {
          const [bx, by] = points[(i + 1) % points.length];
          const [dx, dy] = [bx - ax, by - ay];
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          return Math.hypot(ax + t * dx - x, ay + t * dy - y);
        }));
        near(gap, 0, 0.01);
      }
    }
  }
});

test('both sets of colours name the same things', () => {
  assert.deepEqual(Object.keys(COLOURS.light), Object.keys(COLOURS.dark));
});

test('the drill is drawn at every angle, and its places close up', () => {
  for (const shape of shapes) {
    for (const turned of [0, 0.4, 2, 6.2]) {
      const { ctx, spots } = notebook();
      drawDrill(ctx, shape, turned, COLOURS.light);
      assert.ok(spots.length > 100);
      const places = passes(shape, turned);
      places.slice(1).forEach((points, i) => points.forEach(([x, y], k) => assert.ok(Math.hypot(x - places[i][k][0], y - places[i][k][1]) < 0.06)));
    }
  }
  assert.equal(passes(regular(3), 6).length, 61);
  assert.ok(DRILL.near.x + DRILL.near.part * DRILL.near.scale < DRILL.width);
});

test('nothing is drawn as cut that the bit has not reached', () => {
  // Each sliver runs from the middle of the square to a corner of the bit, which is part of its place.
  const shape = regular(3);
  for (const points of passes(shape, 6)) {
    const inside = points.every(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      return (bx - ax) * (0.5 - ay) - (by - ay) * (0.5 - ax) > -1e-9;
    });
    assert.ok(inside);
  }
});

test('the knobs lie on the corners of the shape, inside the picture', () => {
  const shape = evenShape(uneven);
  const joints = star(uneven);
  const centre = [joints[0][0] - shape.arcs[0].x, joints[0][1] - shape.arcs[0].y];
  const { ctx, spots } = notebook();
  drawOwn(ctx, shape, joints, centre, 0, COLOURS.light);
  within(spots, EDIT);
  const edge = outline(shape).map((point) => onEdit(point, [0, 0]));
  for (const joint of joints) {
    const [x, y] = onEdit(joint, centre);
    near(Math.min(...edge.map(([u, v]) => Math.hypot(u - x, v - y))), 0);
    const back = offEdit([x, y], centre);
    near(back[0], joint[0]);
    near(back[1], joint[1]);
  }
});
