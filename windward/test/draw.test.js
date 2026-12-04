import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besideMid, boatAxes, drawPolar, drawScene, fitScale, ringStep } from '../src/draw.js';
import { CRAFTS, DEG, bestVmg, boatSpeed, noGoEdge, polar } from '../src/sail.js';

// A 2D context that records calls and accepts any property.
function recorder() {
  const calls = [];
  return new Proxy({ calls }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => calls.push([key, ...args]);
    },
    set(target, key, value) {
      calls.push(['set', key, value]);
      return true;
    },
  });
}

const colours = {
  ink: '#222222', muted: '#666666', rule: '#cccccc', accent: '#b5452a', wind: '#2c6e98', go: '#2f7d4a', panel: '#fbfbf7',
};
const texts = (ctx) => ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
const close = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test('a heading turns the boat clockwise from the wind', () => {
  const north = boatAxes(0);
  close(north.fwd[0], 0); close(north.fwd[1], -1);
  close(north.right[0], 1); close(north.right[1], 0);
  const east = boatAxes(90 * DEG);
  close(east.fwd[0], 1); close(east.fwd[1], 0);
  close(east.right[0], 0); close(east.right[1], 1);
});

test('scales fit the longest vector into the room, and nothing into nothing', () => {
  assert.equal(fitScale([2, -8, 4], 100), 12.5);
  assert.equal(fitScale([0, 0], 100), 0);
});

test('labels sit beside a segment on the side away from the inside point', () => {
  const right = besideMid([0, 0], [0, 100], [-10, 50]);
  assert.deepEqual(right, { at: [14, 50], align: 'left' });
  const left = besideMid([0, 0], [0, 100], [10, 50]);
  assert.deepEqual(left, { at: [-14, 50], align: 'right' });
  const below = besideMid([0, 0], [100, 0], [50, -10]);
  assert.deepEqual(below, { at: [50, 14], align: 'center' });
});

test('ring spacing grows with the fastest speed', () => {
  assert.equal(ringStep(0.65), 0.2);
  assert.equal(ringStep(1.2), 0.25);
  assert.equal(ringStep(2.4), 0.5);
  assert.equal(ringStep(4.6), 1);
});

test('the scene labels the winds and both forces of a moving boat', () => {
  const W = 5;
  const p = polar(W, CRAFTS.dinghy, 5);
  const state = boatSpeed(60 * DEG, W, CRAFTS.dinghy);
  const ctx = recorder();
  drawScene(ctx, 820, 520, { beta: 60 * DEG, W, noGo: noGoEdge(p), state }, colours);
  const t = texts(ctx);
  for (const want of ['true wind 5.0 m/s', 'no-go zone', 'the wind on board', 'true', 'boat\'s headwind']) {
    assert.ok(t.includes(want), `missing "${want}"`);
  }
  assert.ok(t.some((x) => x.startsWith('drive ')));
  assert.ok(t.some((x) => x.startsWith('sideways ')));
  assert.ok(t.includes(`apparent ${state.apparent.toFixed(1)} m/s`));
});

test('the wind triangle closes: true wind plus headwind is the apparent wind', () => {
  const W = 5;
  const beta = 70 * DEG;
  const state = boatSpeed(beta, W, CRAFTS.keelboat);
  const ctx = recorder();
  drawScene(ctx, 820, 520, { beta, W, noGo: 30, state }, colours);
  // An arrow is a shaft (moveTo, lineTo, stroke) from its start, then a head
  // (moveTo the tip, two lineTo, closePath). The last three arrows drawn are
  // the true wind, the headwind and the apparent wind.
  const arrows = [];
  const k = ctx.calls;
  for (let i = 0; i + 6 < k.length; i += 1) {
    if (k[i][0] === 'moveTo' && k[i + 1][0] === 'lineTo' && k[i + 2][0] === 'stroke'
      && k[i + 3][0] === 'beginPath' && k[i + 4][0] === 'moveTo' && k[i + 7] && k[i + 7][0] === 'closePath') {
      arrows.push([k[i][1], k[i][2], k[i + 4][1], k[i + 4][2]]);
    }
  }
  assert.ok(arrows.length >= 3);
  const [tw, hw, aw] = arrows.slice(-3);
  // The true wind points straight down; the headwind points against the heading.
  close(tw[0], tw[2], 1e-6);
  assert.ok(tw[3] > tw[1]);
  const hx = hw[2] - hw[0];
  const hy = hw[3] - hw[1];
  close(Math.atan2(hx, -hy), beta - Math.PI, 1e-6);
  // The apparent wind starts where the true wind starts and points the way
  // the sum of the other two does.
  close(aw[0], tw[0], 1e-6);
  close(aw[1], tw[1], 1e-6);
  const sx = tw[2] - tw[0] + hx;
  const sy = tw[3] - tw[1] + hy;
  close(Math.atan2(aw[3] - aw[1], aw[2] - aw[0]), Math.atan2(sy, sx), 1e-6);
  // Lengths are in proportion to the speeds.
  close(Math.hypot(sx, sy) / Math.hypot(0, tw[3] - tw[1]), state.apparent / W, 1e-6);
});

test('a boat stopped dead in the wind gets no sideways label and no headwind arrow', () => {
  const state = boatSpeed(0, 5, CRAFTS.dinghy);
  const ctx = recorder();
  drawScene(ctx, 820, 520, { beta: 0, W: 5, noGo: 30, state }, colours);
  const t = texts(ctx);
  assert.ok(!t.includes('boat\'s headwind'));
  assert.ok(t.includes('apparent 5.0 m/s'));
});

test('the polar draws both tacks, the wind ring when a craft beats the wind, and the best headings', () => {
  const W = 5;
  const points = polar(W, CRAFTS.iceboat, 2);
  const { up, down } = bestVmg(points);
  const ctx = recorder();
  drawPolar(ctx, 820, 470, { points, W, heading: { deg: 90, speed: boatSpeed(90 * DEG, W, CRAFTS.iceboat).speed }, up, down }, colours);
  const t = texts(ctx);
  assert.ok(t.includes(`best upwind, ${up.deg}°`));
  assert.ok(t.includes(`best downwind, ${down.deg}°`));
  assert.ok(t.includes('1×') && t.includes('5×'), t.join(' | '));
  for (const d of [0, 30, 60, 90, 120, 150, 180]) assert.ok(t.includes(`${d}°`));
  // The wind ring is dashed and has the radius of one ring step of five.
  const dash = ctx.calls.findIndex((c) => c[0] === 'setLineDash' && c[1][0] === 6);
  const ring = ctx.calls.slice(dash).find((c) => c[0] === 'arc');
  const R = Math.min(820 / 2 - 80, 470 / 2 - 34);
  close(ring[3], R / 5, 1e-9);
  // Two curves of one point per heading each.
  const lines = ctx.calls.filter((c) => c[0] === 'lineTo').length;
  assert.ok(lines >= 2 * (points.length - 1));
});

test('a dinghy\'s polar has no wind ring: it never reaches the wind\'s speed', () => {
  const W = 5;
  const points = polar(W, CRAFTS.dinghy, 5);
  const { up, down } = bestVmg(points);
  const ctx = recorder();
  drawPolar(ctx, 820, 470, { points, W, heading: { deg: 45, speed: 2 }, up, down }, colours);
  assert.ok(!ctx.calls.some((c) => c[0] === 'setLineDash' && c[1][0] === 6));
});

test('a wide scene puts the wind triangle beside the boat, a tall one underneath', async () => {
  const { sceneLayout } = await import('../src/draw.js');
  const wide = sceneLayout(820, 520);
  assert.ok(wide.panel[0] > wide.centre[0] + wide.L / 2, 'panel to the right of the boat');
  assert.ok(wide.panel[0] + wide.panel[2] <= 820);
  const tall = sceneLayout(480, 760);
  assert.ok(tall.panel[1] > tall.centre[1] + tall.L / 2, 'panel below the boat');
  assert.ok(tall.panel[1] + tall.panel[3] <= 760);
  assert.ok(tall.seaBottom <= tall.panel[1], 'wind streaks stop above the panel');
  // The no-go wedge (radius 1.05 L) and its label stay on the canvas.
  for (const [lay, h] of [[wide, 520], [tall, 760]]) {
    assert.ok(lay.centre[1] - lay.L * 1.05 - 18 > 0);
    assert.ok(lay.centre[1] + lay.L / 2 < h);
  }
});

test('on a tall canvas the scene draws no streak over the wind triangle', () => {
  const state = boatSpeed(60 * DEG, 5, CRAFTS.dinghy);
  const ctx = recorder();
  drawScene(ctx, 480, 760, { beta: 60 * DEG, W: 5, noGo: 26, state }, colours);
  const rect = ctx.calls.find((c) => c[0] === 'strokeRect');
  const panelTop = rect[2];
  assert.ok(panelTop > 760 / 2, `panel top ${panelTop}`);
  // The streaks are every path drawn before the 'true wind' label.
  const labelAt = ctx.calls.findIndex((c) => c[0] === 'fillText' && c[1].startsWith('true wind'));
  const streakYs = ctx.calls.slice(0, labelAt).filter((c) => c[0] === 'moveTo' || c[0] === 'lineTo').map((c) => c[2]);
  assert.ok(streakYs.length > 20);
  assert.ok(Math.max(...streakYs) < panelTop, `lowest streak point ${Math.max(...streakYs)}`);
});

test('every line of the scene stays on the canvas, wide or tall, on any heading', () => {
  for (const [w, h] of [[820, 520], [480, 760]]) {
    for (const craft of Object.values(CRAFTS)) {
      for (let deg = 0; deg <= 180; deg += 15) {
        const state = boatSpeed(deg * DEG, 6, craft);
        const ctx = recorder();
        drawScene(ctx, w, h, { beta: deg * DEG, W: 6, noGo: 30, state }, colours);
        for (const c of ctx.calls) {
          if (c[0] !== 'moveTo' && c[0] !== 'lineTo') continue;
          assert.ok(c[1] >= -1 && c[1] <= w + 1 && c[2] >= -1 && c[2] <= h + 1,
            `${w}x${h} ${craft.name} ${deg}°: ${c[0]} ${c[1].toFixed(1)}, ${c[2].toFixed(1)}`);
        }
      }
    }
  }
});

test('the polar leaves out the boat\'s dot when its speed is not known', () => {
  const W = 5;
  const points = polar(W, CRAFTS.dinghy, 5);
  const { up, down } = bestVmg(points);
  const dots = (speed) => {
    const ctx = recorder();
    drawPolar(ctx, 820, 470, { points, W, heading: { deg: 60, speed }, up, down }, colours);
    return ctx.calls.filter((c) => c[0] === 'arc' && c[3] === 5.5).length;
  };
  assert.equal(dots(2), 1);
  assert.equal(dots(null), 0);
});

test('a line runs to the edge of its box and no further', async () => {
  const { reach } = await import('../src/draw.js');
  assert.equal(reach([10, 10], [1, 0], [0, 0, 100, 100]), 90);
  assert.equal(reach([10, 10], [0, -1], [0, 0, 100, 100]), 10);
  const r = reach([50, 50], [Math.SQRT1_2, Math.SQRT1_2], [0, 0, 100, 80]);
  assert.ok(Math.abs(r - 30 * Math.SQRT2) < 1e-9);
  assert.equal(reach([150, 50], [1, 0], [0, 0, 100, 100]), 0);
});
