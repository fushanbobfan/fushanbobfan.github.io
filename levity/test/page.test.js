import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeSpring, continuum, systemCentre, centreOfMass, weightRadius, collapseFormula, kickFormula, hanging, G } from '../src/spring.js';
import { story, compare } from '../src/readout.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

const presets = [...html.matchAll(/<button type="button"((?: data-\w+="[-\d.]+")+)>([^<]+)</g)].map((m) => ({
  label: m[2],
  ...Object.fromEntries([...m[1].matchAll(/data-(\w+)="([-\d.]+)"/g)].map((d) => [d[1], Number(d[2])])),
}));
const springOf = (p) => makeSpring({
  mass: p.mass / 1000, stiffness: p.stiffness, closedLength: p.closed / 100, weight: p.weight / 1000,
});

test('every element the script looks up by id is on the page', () => {
  const ids = new Set([...main.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size >= 15);
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`), id);
});

test('every slider and preset starts inside the limits and on a step', () => {
  const ranges = {};
  for (const m of html.matchAll(/<input id="([\w-]+)" type="range" min="([-\d.]+)" max="([\d.]+)" step="([\d.]+)" value="([-\d.]+)">/g)) {
    const [min, max, step, value] = m.slice(2).map(Number);
    ranges[m[1]] = [min, max, step];
    assert.ok(value >= min && value <= max, m[1]);
    const steps = (value - min) / step;
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${m[1]} starts on a step`);
  }
  assert.deepEqual(Object.keys(ranges).sort(), ['closed', 'mass', 'stiffness', 'weight']);
  assert.equal(presets.length, 5);
  for (const p of presets) {
    assert.deepEqual(Object.keys(p).filter((k) => k !== 'label').sort(), Object.keys(ranges).sort(), p.label);
    for (const k of Object.keys(ranges)) {
      const [min, max, step] = ranges[k];
      assert.ok(p[k] >= min && p[k] <= max, `${p.label}: ${k}`);
      const steps = (p[k] - min) / step;
      assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${p.label}: ${k} on a step`);
    }
  }
});

test('the presets show what their names promise', () => {
  const by = Object.fromEntries(presets.map((p) => [p.label, continuum(springOf(p))]));
  const bare = by['The bare spring'];
  const tennis = by['A tennis ball on the bottom'];
  const heavy = by['A 200 g weight'];
  // A weight makes the bottom wait longer, and more weight longer still, but
  // never as long as sqrt(M / k).
  assert.ok(bare.collapse < tennis.collapse && tennis.collapse < heavy.collapse);
  assert.ok(heavy.collapse < Math.sqrt(0.2 / 1));
  // A light, stiff spring collapses fastest; a heavy, soft one slowest.
  const times = Object.values(by).map((c) => c.collapse);
  assert.equal(Math.min(...times), by['Light and stiff'].collapse);
  assert.equal(Math.max(...times), by['Heavy and soft'].collapse);
});

test('the weight is drawn the size of a tennis ball at 57 g, and grows as the cube root', () => {
  assert.equal(weightRadius(0), 0);
  assert.ok(Math.abs(weightRadius(0.057) - 0.0335) < 1e-12);
  assert.ok(Math.abs(weightRadius(0.057 * 8) - 0.067) < 1e-12);
});

test('the centre of mass shown counts the weight at the middle of its ball', () => {
  const sp = makeSpring({ mass: 0.1, stiffness: 3, closedLength: 0.02, weight: 0.2 });
  const s = hanging(sp);
  const r = weightRadius(0.2);
  // Worked directly: coils at their places, the ball's centre r below the last coil.
  let mx = 0;
  for (let i = 0; i < sp.n; i++) mx += (sp.mass / sp.n) * s.x[i];
  mx += 0.2 * (s.x[sp.n - 1] + r);
  assert.ok(Math.abs(systemCentre(s, sp) - mx / 0.3) < 1e-12);
  assert.ok(systemCentre(s, sp) - centreOfMass(s, sp) > 0.03);
  // Without a weight the two agree.
  const bare = makeSpring();
  assert.equal(systemCentre(hanging(bare), bare), centreOfMass(hanging(bare), bare));
});

test('the collapse formula shown matches the one computed', () => {
  assert.equal(collapseFormula(0), '√(M / 3k)');
  assert.equal(collapseFormula(0.05), '√(M (M + 3w) / (3k (M + w)))');
  // The general formula with w = 0 gives the bare one.
  const sp = makeSpring();
  const M = sp.mass;
  const k = sp.stiffness;
  assert.ok(Math.abs(continuum(sp).collapse - Math.sqrt((M * M) / (3 * k * M))) < 1e-15);
});

test('the starting speed formula shown matches the one computed', () => {
  for (const w of [0, 0.057]) {
    const sp = makeSpring({ weight: w });
    const M = sp.mass;
    const k = sp.stiffness;
    const shown = w > 0 ? ((M + w) * G) / Math.sqrt(k * M) : G * Math.sqrt(M / k);
    assert.ok(Math.abs(continuum(sp).kick - shown) < 1e-12);
  }
  assert.equal(kickFormula(0), 'g √(M / k)');
  assert.equal(kickFormula(0.1), '(M + w) g / √(k M)');
});

test('the sentences change with a weight on the bottom', () => {
  const info = { t: 0.1, lump: 10, coils: 80, collapse: 0.3, weight: 0.057 };
  assert.match(story('hanging', info), /57 g weight/);
  assert.match(story('falling', info), /the bottom and the weight have not moved/);
  assert.match(story('falling', { ...info, weight: 0 }), /the bottom has not moved\.$/);
  assert.match(story('landed', info), /^The weight hit the floor/);
  assert.match(story('landed', { ...info, weight: 0 }), /^The spring hit the floor/);
  assert.doesNotMatch(story('hanging', { ...info, weight: 0 }), /weight\./);
  // With a weight the top no longer falls exactly three times as far as the ball.
  const c = continuum(makeSpring({ weight: 0.057 }));
  assert.ok(c.topDrop / c.ballDrop > 3);
  assert.match(compare(c), /times as far as a ball/);
});

test('with a weight, the hanging chain still matches the rope and its bottom coil holds the weight', () => {
  const sp = makeSpring({ weight: 0.2 });
  const x = hanging(sp).x;
  const last = x[sp.n - 1] - x[sp.n - 2] - sp.gap;
  // The last piece carries the last coil and the weight.
  assert.ok(Math.abs(last - ((sp.mass / sp.n + 0.2) * 9.81) / sp.ks) < 1e-15);
  assert.ok(Math.abs(x[sp.n - 1] - continuum(sp).length) < 1e-12);
});
