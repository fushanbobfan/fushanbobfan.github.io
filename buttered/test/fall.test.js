import { test } from 'node:test';
import assert from 'node:assert/strict';
import { G, butterDown, flying, landing, spotAt, tip } from '../src/fall.js';

const near = (got, want, by, words) => assert.ok(Math.abs(got - want) <= by, `${words ?? ''} ${got} is not ${want}`);
const degrees = (turn) => (turn * 180) / Math.PI;
const slices = [];
for (const size of [0.02, 0.1, 0.2]) {
  for (const part of [0.02, 0.2, 0.7]) {
    for (const speed of [0, 0.05, 0.4, 2]) {
      for (const rub of [0.1, 0.25, 0.8]) slices.push({ size, out: (part * size) / 2, speed, rub });
    }
  }
}

test('a slice that cannot slide turns as energy says', () => {
  for (const out of [0.002, 0.01, 0.03]) {
    const { end } = tip({ size: 0.1, out, rub: 1e9 });
    near(degrees(end.turn), 90, 0.05);
    near(end.spin, Math.sqrt((2 * G * out) / (out ** 2 + 0.05 ** 2 / 3)), 0.002);
  }
});

test('it starts to slide where friction gives out', () => {
  for (const rub of [0.1, 0.25, 0.8]) {
    for (const out of [0.002, 0.01, 0.03]) {
      const { slipped } = tip({ size: 0.1, out, rub });
      near(Math.tan(slipped), rub / (1 + 9 * (out / 0.05) ** 2), 0.001);
    }
  }
});

test('without friction no energy is lost, and with it some is', () => {
  const energy = ({ size, ...rest }) => {
    const { end } = tip({ size, ...rest });
    return (end.vx ** 2 + end.vy ** 2 + (size ** 2 / 12) * end.spin ** 2) / 2 - G * end.y;
  };
  for (const speed of [0, 0.3, 1]) {
    const slice = { size: 0.1, out: 0.005, speed };
    near(energy({ ...slice, rub: 0 }), speed ** 2 / 2, 1e-5);
    assert.ok(energy({ ...slice, rub: 0.3 }) < speed ** 2 / 2 - 0.001);
  }
});

test('every slice leaves the edge, and never passes through it on the way down', () => {
  for (const slice of slices) {
    const tipped = tip(slice);
    assert.ok(tipped.end.time < 2, JSON.stringify(slice));
    // Where the edge of the table is, seen from the slice: along it, and above or below it.
    let under = true;
    for (let after = 0; after < 0.5; after += 0.0005) {
      const { x, y, turn } = flying(tipped, after);
      const along = -x * Math.cos(turn) - y * Math.sin(turn);
      const above = y * Math.cos(turn) - x * Math.sin(turn);
      if (Math.abs(along) < tipped.half * 0.999) assert.ok(!under || above < 1e-5, `${JSON.stringify(slice)} ${after} ${above}`);
      under = above < 1e-5;
    }
  }
});

test('it lands with its lowest edge on the floor', () => {
  for (const slice of slices) {
    const tipped = tip(slice);
    for (const height of [0.25, 0.75, 3]) {
      const spot = landing(tipped, height);
      near(spot.y + tipped.half * Math.abs(Math.sin(spot.turn)), height, 1e-5);
      near(spotAt(tipped, spot.time).turn, spot.turn, 1e-9);
    }
  }
});

test('the picture shows one smooth movement', () => {
  const tipped = tip({ size: 0.1, out: 0.005, rub: 0.25 });
  let last = spotAt(tipped, 0);
  assert.deepEqual([last.turn, last.y], [0, 0]);
  for (let i = 1; i <= 24; i += 1) {
    const spot = spotAt(tipped, i / 60);
    assert.ok(spot.turn >= last.turn && spot.y >= last.y);
    assert.ok(spot.turn - last.turn < 0.2);
    last = spot;
  }
});

test('four times the size takes twice the time and lands the same', () => {
  const small = tip({ size: 0.05, out: 0.003, speed: 0.2, rub: 0.3 });
  const large = tip({ size: 0.2, out: 0.012, speed: 0.4, rub: 0.3 });
  const [a, b] = [landing(small, 0.4), landing(large, 1.6)];
  near(b.turn, a.turn, 0.002);
  near(b.time, 2 * a.time, 0.0002);
});

test('from a kitchen table it lands on its butter, from three metres on its back', () => {
  const tipped = tip({ size: 0.1, out: 0.005, rub: 0.25 });
  near(degrees(landing(tipped, 0.75).turn), 233, 1);
  assert.ok(butterDown(landing(tipped, 0.75).turn));
  near(degrees(landing(tipped, 3).turn), 441, 1);
  assert.ok(!butterDown(landing(tipped, 3).turn));
});

test('a slice may meet a very low floor while it still leans on the table', () => {
  for (const slice of slices) {
    const tipped = tip(slice);
    const spot = landing(tipped, 0.05);
    near(spot.y + tipped.half * Math.abs(Math.sin(spot.turn)), 0.05, 1e-4);
    assert.equal(spot.leaning, spot.time < tipped.end.time);
  }
  const spot = landing(tip({ size: 0.2, out: 0.08, rub: 0.8 }), 0.05);
  assert.equal(spot.leaning, true);
  near(degrees(spot.turn), 16, 0.5);
  assert.equal(landing(tip({ size: 0.1, out: 0.005, rub: 0.25 }), 0.75).leaning, false);
});

test('a pushed slice that stops and slides again has slid from the start', () => {
  assert.equal(tip({ size: 0.1, out: 0.005, speed: 0.05, rub: 0.8 }).slipped, null);
});
