import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HIT, PLACE, RISE, TALL, eyeAt, smear, standing, trace } from '../src/optics.js';
import { CLOSE, WHOLE, lookup, looking, mirrorBox, plankAt, render } from '../src/view.js';
import { COLOURS, SHEET, fromPad, onPad } from '../src/draw.js';

const near = (a, b, within = 1e-9) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);
const eye = eyeAt(PLACE);

test('a point shows up where the line of sight through that pixel leads to it', () => {
  for (const frame of [WHOLE, CLOSE]) {
    for (const from of [eye, eyeAt({ turn: 50, far: 30, high: 25 })]) {
      const camera = looking(from, frame, 960, 640);
      const [x, y] = camera.place(frame.aim);
      near(x, 480, 1e-6);
      near(y, 320, 1e-6);
      const point = [2, -5, 1];
      const dir = camera.towards(...camera.place(point));
      const t = (point[2] - from[2]) / dir[2];
      near(from[0] + t * dir[0], 2, 1e-6);
      near(from[1] + t * dir[1], -5, 1e-6);
    }
  }
});

test('things to the right are on the right, and higher ones higher', () => {
  const camera = looking(eye, WHOLE, 960, 720);
  assert.ok(camera.place([5, 0, 0])[0] > camera.place([-5, 0, 0])[0]);
  assert.ok(camera.place([0, 0, 5])[1] < camera.place([0, 0, 0])[1]);
});

test('the whole sheet and the whole mirror fit in the wide view', () => {
  const camera = looking(eye, WHOLE, 960, 720);
  const corners = [SHEET.left, SHEET.right].flatMap((x) => [SHEET.near, SHEET.far].map((y) => [x, y, 0]));
  for (const point of [...corners, [0, 3.3, TALL], [0, 0, TALL]]) {
    const [x, y] = camera.place(point);
    assert.ok(x > 0 && x < 960 && y > 0 && y < 720, `${point}: ${x}, ${y}`);
  }
});

// A sheet with one dark blot where the smear puts (u, v).
function blotted(u, v, radius) {
  const dense = 20;
  const width = (SHEET.right - SHEET.left) * dense;
  const height = (SHEET.far - SHEET.near) * dense;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  const { x, y } = smear(u, v, radius);
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      if (Math.hypot(SHEET.left + i / dense - x, SHEET.far - j / dense - y) < 0.25) data.fill(0, 4 * (j * width + i), 4 * (j * width + i) + 3);
    }
  }
  return { data, width, height, dense, left: SHEET.left, far: SHEET.far };
}

test('a blot on the smear is seen in the mirror at its place in the picture', () => {
  const [width, height] = [480, 320];
  for (const [u, v] of [[0.5, 0.6], [0.2, 1.1], [0.85, 0.3]]) {
    const camera = looking(eye, CLOSE, width, height);
    const image = render({ data: new Uint8ClampedArray(width * height * 4), width, height }, camera, 3, blotted(u, v, 3), { desk: [[255, 255, 255], [255, 255, 255]], wall: [255, 255, 255] }, 2);
    const seen = [];
    for (let py = 0; py < height; py++) {
      for (let px = 0; px < width; px++) {
        if (image.data[4 * (py * width + px)] < 100 && trace(eye, camera.towards(px + 0.5, py + 0.5), 3).hit === HIT.MIRROR) seen.push([px + 0.5, py + 0.5]);
      }
    }
    assert.ok(seen.length > 3);
    const [x, y] = camera.place(standing(u, v, 3));
    near(seen.reduce((sum, p) => sum + p[0], 0) / seen.length, x, 1.5);
    near(seen.reduce((sum, p) => sum + p[1], 0) / seen.length, y, 1.5);
  }
});

test('looking up a colour blends neighbours and falls off the sheet onto the desk', () => {
  const data = new Uint8ClampedArray([0, 0, 0, 255, 100, 100, 100, 255, 0, 0, 0, 255, 100, 100, 100, 255]);
  const sheet = { data, width: 2, height: 2, dense: 1, left: 0, far: 2 };
  const out = [];
  lookup(sheet, 1, 1, [[7, 8, 9], [1, 2, 3]], out);
  near(out[0], 50, 0.2);
  lookup(sheet, 0.1, 1, [[7, 8, 9], [1, 2, 3]], out);
  near(out[0], 0, 0.2);
  for (const [x, y] of [[-0.1, 1], [2.1, 1], [1, -0.1], [1, 2.1]]) {
    lookup(sheet, x, y, [[7, 8, 9], [1, 2, 3]], out);
    assert.deepEqual(out, [7, 8, 9]);
  }
});

test('planks change shade from one to the next, the same on both sides', () => {
  const desk = ['a', 'b'];
  assert.deepEqual([-14, -13, -5, -4, 0, 4, 5, 13, 14].map((x) => plankAt(desk, x)), ['a', 'b', 'b', 'a', 'a', 'a', 'b', 'b', 'a']);
});

test('the box around the mirror holds all of it', () => {
  const camera = looking(eye, WHOLE, 240, 160);
  const [x0, y0, x1, y1] = mirrorBox(camera, 3, 240, 160);
  for (let py = 0; py < 160; py++) {
    for (let px = 0; px < 240; px++) {
      const { hit } = trace(eye, camera.towards(px + 0.5, py + 0.5), 3);
      if (hit === HIT.MIRROR || hit === HIT.LID) assert.ok(px >= x0 && px <= x1 && py >= y0 && py <= y1);
    }
  }
});

test('the pad and the picture agree on where things are', () => {
  const [u, v] = fromPad(...onPad([0.3, 0.9]));
  near(u, 0.3);
  near(v, 0.9);
  near(onPad([0, RISE])[1], 0);
  assert.ok(COLOURS.light.desk && COLOURS.dark.desk);
});
