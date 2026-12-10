import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  speed, percent, micro, plural, whyTable, pushBursts, summarize, story, strikerSentence, MODE_NOTE,
} from '../src/readout.js';
import { makeCradle, lift, advance } from '../src/physics.js';

const DEG = Math.PI / 180;

function first(options, lifts) {
  const c = makeCradle({ drag: 0, ...options });
  lift(c, lifts);
  while (!c.firstEpisode) advance(c, 0.005);
  return { c, s: summarize(c.firstEpisode, c.masses) };
}

test('units and words', () => {
  assert.equal(speed(-0.716), '0.72 m/s');
  assert.equal(percent(0.9888), '98.9%');
  assert.equal(percent(0.333, 0), '33%');
  assert.equal(micro(2.06e-4), '206 µs');
  assert.equal(micro(4.33e-3), '4.3 ms');
  assert.equal(plural(1, 'ball'), '1 ball');
  assert.equal(plural(3, 'ball'), '3 balls');
});

test('only as many balls out as came in keep both momentum and energy', () => {
  for (let n = 3; n <= 7; n++) {
    for (let k = 1; k < n; k++) {
      const rows = whyTable(n, k);
      assert.equal(rows.length, n);
      assert.deepEqual(rows.filter((r) => r.works).map((r) => r.out), [k]);
      for (const r of rows) {
        // Momentum: out × speed = k. Energy: out × speed² = k × (energy ratio).
        assert.ok(Math.abs(r.out * r.speed - k) < 1e-12);
        assert.ok(Math.abs(r.out * r.speed ** 2 - k * r.energy) < 1e-12);
      }
    }
  }
  const rows = whyTable(5, 2);
  assert.match(rows[0].verdict, /out of nothing/);
  assert.equal(rows[3].verdict, 'would lose 50% of the energy');
});

test('impact bursts: one push, separate knocks, and light taps left out', () => {
  const s = (t, ...f) => ({ t, f });
  assert.deepEqual(pushBursts([]), { end: 0, count: 0 });
  const one = [s(0, 0, 0), s(1e-5, 50, 0), s(2e-5, 100, 20), s(3e-5, 0, 80), s(4e-5, 0, 0)];
  assert.deepEqual(pushBursts(one), { end: 3e-5, count: 1 });
  const knocks = [...one, s(2e-3, 0, 0), s(2.01e-3, 100, 0), s(2.02e-3, 100, 0), s(2.03e-3, 0, 0)];
  assert.deepEqual(pushBursts(knocks), { end: 2.02e-3, count: 2 });
  const tap = [...one, s(5e-3, 0, 0), s(5.001e-3, 0, 3), s(5.002e-3, 0, 0)];
  assert.deepEqual(pushBursts(tap), { end: 3e-5, count: 1 });
});

test('the summary of the textbook picture: two in, two out, nothing left behind', () => {
  const { s } = first({ mode: 'ideal' }, [{ side: 'left', count: 2, angle: 25 * DEG }]);
  assert.equal(s.strikers, 2);
  assert.equal(s.leavers, 2);
  assert.ok(Math.abs(s.kept - 1) < 1e-6);
  assert.ok(Math.abs(s.shares[3] + s.shares[4] - 1) < 1e-3);
  assert.deepEqual(s.before.map((v) => Math.round(v)), [1, 1, 0, 0, 0]);
  const text = story(s, 'ideal');
  assert.match(text, /^2 balls came in at 0\.\d\d m\/s and exactly 2 left at the same speed/);
});

test('instant bounces that lose energy say how much is still moving', () => {
  const { s } = first({ mode: 'ideal', restitution: 0.9 }, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  assert.ok(s.kept < 0.9);
  assert.match(story(s, 'ideal'), /of the energy is still moving/);
});

test('the summary of touching steel balls: one push, a little left behind', () => {
  const { s } = first({}, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  assert.equal(s.knocks, 1);
  assert.ok(s.duration > 1e-4 && s.duration < 4e-4, String(s.duration));
  assert.ok(Math.abs(s.kept - 1) < 1e-4);
  const text = story(s, 'hertz');
  assert.match(text, /The push crossed the row in \d+ µs/);
  assert.match(text, /springs pressed together/);
  assert.doesNotMatch(text, /lost/);
});

test('balls hung apart meet in separate knocks', () => {
  const { c, s } = first({ gap: 0.001 }, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  assert.equal(s.knocks, c.n - 1);
  assert.match(story(s, 'hertz', 0.001), /met in 4 separate knocks over [\d.]+ ms/);
  assert.match(story(s, 'hertz', 0.001), /one pair at a time/);
});

test('steel balls that lose energy say how much went into the squeeze', () => {
  const { s } = first({ restitution: 0.9 }, [{ side: 'left', count: 1, angle: 25 * DEG }]);
  assert.ok(s.kept < 0.99);
  assert.match(story(s, 'hertz'), /% was lost to the squeeze/);
});

test('every mode has a note', () => {
  assert.deepEqual(Object.keys(MODE_NOTE).sort(), ['hertz', 'ideal']);
});

test('balls that came in and also leave count as leaving', () => {
  const three = first({ mode: 'ideal' }, [{ side: 'left', count: 3, angle: 25 * DEG }]).s;
  assert.equal(three.strikers, 3);
  assert.equal(three.leavers, 3);
  assert.match(story(three, 'ideal'), /exactly 3 left/);
  const sides = first({ mode: 'ideal' }, [{ side: 'left', count: 1, angle: 25 * DEG }, { side: 'right', count: 1, angle: 25 * DEG }]).s;
  assert.equal(sides.leavers, 2);
  assert.match(story(sides, 'ideal'), /exactly 2 left/);
});

test('touching balls get the spring explanation even when little is left behind', () => {
  const { s } = first({ count: 3 }, [{ side: 'left', count: 2, angle: 25 * DEG }]);
  assert.match(story(s, 'hertz', 0), /springs pressed together/);
  assert.doesNotMatch(story(s, 'hertz', 0), /Hung apart/);
});

test('a light striker bounces back and says why; a heavy one shares its speed along the row', () => {
  const light = first({ materials: ['aluminium'], mode: 'ideal' }, [{ side: 'left', count: 1, angle: 25 * DEG }]).s;
  assert.ok(light.striker.massRatio < 0.5);
  assert.ok(light.striker.after < -0.4);
  assert.match(story(light, 'ideal'), /bounced back at 4\d% of its speed: a lighter ball/);
  assert.match(story(light, 'ideal'), /no bounce passes the whole speed on/);
  assert.doesNotMatch(story(light, 'ideal'), /not perfectly elastic/);

  const heavy = first({ materials: ['carbide'] }, [{ side: 'left', count: 1, angle: 25 * DEG }]).s;
  assert.ok(heavy.striker.massRatio > 1.9);
  assert.ok(Math.max(...heavy.ratios) > 1.2, 'the last ball leaves faster than the striker came in');
  assert.ok(strikerSentence({ striker: { after: 0.33, massRatio: 2 } }).includes('a heavier ball cannot hand all its speed'));
  assert.equal(strikerSentence({ striker: { after: 0.05, massRatio: 2 } }), '');
  assert.equal(strikerSentence({ striker: null }), '');
  assert.match(strikerSentence({ striker: { after: -0.2, massRatio: 1 } }), /^ The striker bounced back at 20% of its speed\.$/);
});

test('equal balls hung apart are never blamed on different masses', () => {
  const { s } = first({ mode: 'ideal', gap: 0.001 }, [{ side: 'left', count: 1, angle: 5 * DEG }]);
  assert.ok(s.equalMasses);
  const text = story(s, 'ideal', 0.001);
  assert.doesNotMatch(text, /different masses/);
  assert.doesNotMatch(text, /not perfectly elastic/);
});
