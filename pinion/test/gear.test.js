import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULE, SLOPE, gear, outline } from '../src/gear.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ${b}`);

test('a curved side is traced by the end of a thread unwound from the base circle', () => {
  const wheel = gear(20, 'curved');
  const point = (r, turn) => [r * Math.cos(turn), r * Math.sin(turn)];
  const start = -wheel.half(wheel.base);
  for (const roll of [0.1, 0.3, 0.5]) {
    const [x, y] = [Math.cos(start + roll), Math.sin(start + roll)];
    const end = [wheel.base * (x + roll * y), wheel.base * (y - roll * x)];
    const r = Math.hypot(...end);
    const side = point(r, -wheel.half(r));
    near(end[0], side[0]);
    near(end[1], side[1]);
  }
});

test('a wedge has straight sides that lean by the slope, a peg has parallel ones', () => {
  for (const [shape, lean] of [['wedge', -Math.tan(SLOPE)], ['peg', 0]]) {
    const wheel = gear(15, shape);
    const points = outline(wheel).slice(3, 13).map(([r, a]) => [r * Math.cos(a), -r * Math.sin(a)]);
    for (let i = 1; i < points.length; i += 1) {
      const [dx, dy] = [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]];
      near(dy / dx, lean);
    }
  }
});

test('teeth leave room for each other and never come to a point', () => {
  for (const shape of ['curved', 'wedge', 'peg']) {
    for (let teeth = 12; teeth <= 40; teeth += 1) {
      const wheel = gear(teeth, shape);
      assert.ok(wheel.half(wheel.tip) * wheel.tip > 0.05 * MODULE, `${shape} ${teeth}`);
      assert.ok(wheel.half(wheel.pitch - MODULE) < wheel.step / 2, `${shape} ${teeth}`);
      assert.ok(outline(wheel).every(([, a]) => Math.abs(a) <= wheel.step / 2), `${shape} ${teeth}`);
      assert.equal(wheel.pitch * 2, teeth * MODULE);
    }
  }
});
