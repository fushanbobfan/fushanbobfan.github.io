import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULE, SLOPE, gear } from '../src/gear.js';
import { blank, carved, left, neck, rack } from '../src/cut.js';

// Is (x, y) inside the rack at this roll? Above its lower edge, that is.
function inside(edge, x, y) {
  for (let n = 1; n < edge.length; n += 1) {
    const [[x0, y0], [x1, y1]] = [edge[n - 1], edge[n]];
    if (x >= x0 && x < x1) return y > y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return false;
}

test('sliding the rack past the blank in small steps leaves the tooth that the formulas give', () => {
  for (const teeth of [6, 9, 14, 24]) {
    const wheel = blank(teeth);
    const rolls = [];
    for (let roll = -1.6; roll <= 1.6; roll += 0.002) rolls.push([roll, rack(wheel, roll, -60, 60)]);
    for (let r = wheel.root + 0.5; r < wheel.tip; r += 2.3) {
      const cut = (angle) => rolls.some(([roll, edge]) => inside(edge, r * Math.sin(angle + roll), r * Math.cos(angle + roll)));
      const { half, by } = left(wheel, r);
      assert.ok(!cut(half - 1e-3), `${teeth} ${r} ${by}: too much is cut`);
      assert.ok(cut(half + 1e-3), `${teeth} ${r} ${by}: too little is cut`);
    }
  }
});

test('from fourteen teeth on, the corners carve nothing from the curve', () => {
  for (let teeth = 6; teeth <= 40; teeth += 1) {
    const whole = teeth >= (2 * 1.25) / Math.sin(SLOPE) ** 2;
    assert.equal(whole, teeth >= 14);
    assert.equal(carved(blank(teeth)) < 1e-5, whole, `${teeth} ${carved(blank(teeth))}`);
  }
});

test('what the sides cut is the curved tooth of the wheels above', () => {
  for (const teeth of [12, 20, 40]) {
    const [wheel, curved] = [blank(teeth), gear(teeth, 'curved')];
    const slimmer = left(wheel, wheel.pitch).half - curved.half(wheel.pitch);
    for (const r of [wheel.pitch - 4, wheel.pitch + 3, wheel.tip]) {
      const found = left(wheel, r);
      assert.equal(found.by, 'side');
      assert.ok(Math.abs(found.half - curved.half(r) - slimmer) < 1e-12);
    }
  }
});

test('the fewer teeth, the thinner their necks, and none is cut through', () => {
  const necks = [];
  for (let teeth = 6; teeth <= 40; teeth += 1) necks.push(neck(blank(teeth)));
  assert.ok(necks.every((share, n) => n === 0 || share >= necks[n - 1] - 1e-9), `${necks}`);
  assert.ok(necks[0] > 0.3 && necks[0] < 0.95, `${necks[0]}`);
  const six = blank(6);
  assert.ok(left(six, six.tip).half * six.tip > 0.05 * MODULE);
});
