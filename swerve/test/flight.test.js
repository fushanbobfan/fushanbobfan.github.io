import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASEBALL, GRAVITY } from '../src/ball.js';
import { FIELD, MPH, aim, fly, pitch } from '../src/flight.js';

const close = (a, b, tol) => Math.abs(a - b) <= tol;
const vacuum = { ...BASEBALL, drag: () => 0 };

test('without air the flight is the textbook parabola', () => {
  const f = fly(vacuum, [0, 0, 2], [20, 0, 5], [0, 0, 0], 16);
  assert.ok(f.reached);
  const t = 16 / 20;
  assert.ok(close(f.end.t, t, 1e-9));
  assert.ok(close(f.end.p[2], 2 + 5 * t - 0.5 * GRAVITY * t * t, 1e-9));
  assert.ok(close(f.end.p[0], 16, 1e-9));
});

test('a ball that lands short stops on the ground', () => {
  const f = fly(vacuum, [0, 0, 1], [5, 0, 0], [0, 0, 0], 16);
  assert.equal(f.reached, false);
  assert.ok(close(f.end.p[2], 0, 1e-9));
  assert.ok(close(f.end.t, Math.sqrt(2 / GRAVITY), 1e-4));
});

test('the aim sends a spinless pitch through the middle of the zone at any speed', () => {
  for (const mph of [55, 80, 100]) {
    const theta = aim(BASEBALL, mph * MPH);
    const p = pitch({ mph, rpm: 0, clock: 12, efficiency: 1 });
    assert.ok(close(p.theta, theta, 1e-12));
    assert.ok(close(p.real.end.p[2], FIELD.target, 1e-6), `${mph} mph`);
    assert.ok(close(p.up, 0, 1e-12) && close(p.right, 0, 1e-12));
  }
});

test('a slower pitch has to be thrown upwards more and drops further', () => {
  const fast = pitch({ mph: 95, rpm: 0, clock: 12, efficiency: 1 });
  const slow = pitch({ mph: 70, rpm: 0, clock: 12, efficiency: 1 });
  assert.ok(slow.theta > fast.theta);
  assert.ok(slow.ghostDrop > fast.ghostDrop);
  assert.ok(slow.time > fast.time);
});

test('a fastball takes about 0.4 s and loses about a tenth of its speed', () => {
  const p = pitch({ mph: 95, rpm: 2300, clock: 12, efficiency: 0.9 });
  assert.ok(p.reached);
  assert.ok(close(p.time, 0.40, 0.02), String(p.time));
  const lost = 1 - p.plateSpeed / (95 * MPH);
  assert.ok(lost > 0.07 && lost < 0.13, String(lost));
});

test('backspin holds a fastball up but it still falls: it never rises', () => {
  const p = pitch({ mph: 95, rpm: 2300, clock: 12, efficiency: 0.9 });
  assert.ok(p.up > 0.35 && p.up < 0.6, String(p.up));
  assert.ok(p.drop > 0, 'still below its launch line');
  assert.ok(p.drop < p.ghostDrop);
  assert.equal(p.climbs, false, 'loses height the whole way');
  // The tenth of the spin that is gyro spin stays fixed in space while the
  // path bends down, so it ends up pushing a little sideways: under a centimetre.
  assert.ok(Math.abs(p.right) < 0.01, String(p.right));
});

test('a slow pitch with heavy backspin does gain height', () => {
  const p = pitch({ mph: 50, rpm: 3500, clock: 12, efficiency: 1 });
  assert.equal(p.climbs, true);
  assert.ok(Math.max(...p.real.samples.map((s) => s.p[2])) > FIELD.releaseHeight);
});

test('the break grows with spin and with the share of it that pushes', () => {
  const up = (rpm, efficiency) => pitch({ mph: 90, rpm, clock: 12, efficiency }).up;
  assert.ok(up(1500, 1) < up(2500, 1));
  assert.ok(up(2500, 0.5) < up(2500, 1));
  const gyro = pitch({ mph: 90, rpm: 2500, clock: 12, efficiency: 0 });
  assert.ok(Math.abs(gyro.up) < 0.005 && Math.abs(gyro.right) < 0.05, 'pure gyro spin moves the ball a few centimetres at most');
});

test('topspin drops a curveball, and a three o\'clock spin moves it to the catcher\'s right', () => {
  const curve = pitch({ mph: 79, rpm: 2500, clock: 6, efficiency: 0.7 });
  assert.ok(curve.up < -0.3, String(curve.up));
  const side = pitch({ mph: 85, rpm: 2400, clock: 3, efficiency: 1 });
  assert.ok(side.right > 0.3, String(side.right));
  assert.ok(Math.abs(side.up) < 0.02, 'sideways spin barely changes the height');
  const mirror = pitch({ mph: 85, rpm: 2400, clock: 9, efficiency: 1 });
  assert.ok(close(mirror.right, -side.right, 1e-9));
});

test('a slow pitch with heavy topspin can bounce before the plate', () => {
  const p = pitch({ mph: 55, rpm: 3500, clock: 6, efficiency: 1 });
  assert.equal(p.reached, false);
  assert.ok(p.real.end.p[0] < FIELD.plateDistance);
});
