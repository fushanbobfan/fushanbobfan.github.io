import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOOT, PAGE, lyingPage, mirrorPage, shrink } from '../src/print.js';
import { RISE, smear } from '../src/optics.js';
import { PICTURES } from '../src/shapes.js';
import { AWAY, CARD } from '../src/slant.js';

const FRAME = [{ points: [[0, 0], [1, 0], [1, RISE], [0, RISE]], colour: '#123456', fill: true }];
const pointsOf = (svg, colour) => [...svg.matchAll(new RegExp(`<path fill="${colour}" d="([^"]*)"`, 'g'))]
  .flatMap(([, d]) => d.split(/[MLZ]+/).filter(Boolean).map((pair) => pair.split(' ').map(Number)));
const near = (a, b, within = 2e-3) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

test('a full picture stays on both pages, at every setting', () => {
  const inside = ([x, y]) => x >= 0 && x <= PAGE.width && y >= 0 && y <= PAGE.height;
  for (let radius = 1.5; radius < 3.31; radius += 0.3) assert.ok(pointsOf(mirrorPage(FRAME, radius), '#123456').every(inside));
  for (let high = 18; high <= 45; high += 3) assert.ok(pointsOf(lyingPage(FRAME, high, false), '#123456').every(inside));
});

test('the page for the mirror is at true size and the right way round', () => {
  const [x, y] = pointsOf(mirrorPage(FRAME, 3), '#123456')[0];
  const spot = smear(0, 0, 3);
  near(x - FOOT.x, spot.x);
  near(FOOT.y - y, spot.y);
  assert.match(mirrorPage(FRAME, 3), /^<svg [^>]*width="26cm" height="18.8cm" viewBox="0 0 26 18.8"/);
  assert.match(mirrorPage(FRAME, 3), /<circle cx="13" cy="3.6" r="3"/);
});

test('from where the page says, the lying picture covers a standing one', () => {
  for (const high of [18, 25, 45]) {
    const svg = lyingPage(FRAME, high, true);
    const [, up, back] = svg.match(/>([\d.]+) cm up and ([\d.]+) cm in front/).map(Number);
    const scale = shrink(high);
    near(up, high * scale, 0.051);
    near(back, AWAY * scale, 0.051);
    // Look from the left end of the page, with the right hand towards its foot.
    const eye = [0, -AWAY * scale, high * scale];
    for (const [px, py] of pointsOf(svg, '#123456')) {
      const [x, y] = [py - PAGE.height / 2, px - 0.2];
      const t = -eye[1] / (y - eye[1]);
      const [across, up2] = [x * t, eye[2] * (1 - t)];
      assert.ok(Math.abs(across) <= (CARD / 2) * scale + 1e-3 && up2 >= -1e-3 && up2 <= CARD * RISE * scale + 1e-3);
    }
  }
});

test('the left of the lying picture is on the left of someone looking along the page', () => {
  const left = [{ points: [[0, 0.5], [0.2, 0.5], [0, 0.7]], colour: '#123456', fill: true }];
  // The right hand is towards the foot of the page, so the left is towards its head.
  assert.ok(pointsOf(lyingPage(left, 25, true), '#123456').every(([, y]) => y < PAGE.height / 2));
});

test('the line to measure from is printed even when the paper is cut away', () => {
  const scale = shrink(25);
  const [, x0, y0, x1, y1] = lyingPage([], 25, true).match(/stroke-width="\.08" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/).map(Number);
  near(x0, 0.2);
  near(x1, 0.2);
  near(y1 - y0, CARD * scale);
  assert.match(lyingPage([], 25, true), /thick line/);
});

test('the line that says 5 cm is 5 cm', () => {
  for (const svg of [mirrorPage([], 3), lyingPage([], 25, true)]) assert.match(svg, /v\.3m0-\.15h5m0-\.15v\.3"\/><text [^>]*>This line is 5 cm/);
});

test('nothing drawn covers the words on either page', () => {
  const boxes = (svg) => [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)">([^<]*)</g)]
    .map(([, x, y, words]) => [Number(x), Number(y) - 0.4, Number(x) + words.length * 0.2, Number(y) + 0.1])
    .filter(([x]) => x !== FOOT.x);
  const clear = (svg) => {
    for (const [x, y] of pointsOf(svg, '#123456')) {
      for (const [x0, y0, x1, y1] of boxes(svg)) assert.ok(!(x > x0 && x < x1 && y > y0 && y < y1), `${x}, ${y}`);
    }
  };
  for (const radius of [1.5, 2.4, 3.3]) clear(mirrorPage(FRAME, radius));
  for (const high of [18, 25, 35, 45]) clear(lyingPage(FRAME, high, false));
});

test('every shape is on the page, and paper only when it is not cut away', () => {
  for (const { shapes } of Object.values(PICTURES)) {
    assert.equal(mirrorPage(shapes, 3).match(/<path fill="#/g)?.length ?? 0, shapes.length);
  }
  assert.match(lyingPage([], 25, false), /<path fill="none" stroke="#555" stroke-width=".03" d="M.*Z"\/>/);
  assert.doesNotMatch(lyingPage([], 25, true), /<path fill="none"[^>]*Z"/);
});
