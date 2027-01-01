import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLOURS } from '../src/draw.js';
import { butterDown, landing, tip } from '../src/fall.js';
import { AXES, COLUMNS, FINE, ROWS, chart, heightOf, saved, turns, valueOf } from '../src/map.js';
import { savedText } from '../src/readout.js';
import { MAP, drawMap, offMap, onMap, shade } from '../src/chart.js';

const SLICE = { size: 0.1, out: 0.005, speed: 0, rub: 0.25 };

test('one fall gives the same landing as a floor at each height', () => {
  for (const slice of [SLICE, { ...SLICE, speed: 0.4 }, { ...SLICE, size: 0.2, out: 0.06 }, { ...SLICE, size: 0.03 }]) {
    const tipped = tip(slice);
    turns(slice).forEach((turn, row) => {
      assert.ok(Math.abs(turn - landing(tipped, heightOf(row)).turn) < 0.002, `${JSON.stringify(slice)} row ${row}`);
    });
  }
});

test('the map has a landing in every cell along every slider', () => {
  for (const axis of Object.keys(AXES)) {
    const cells = chart(axis, SLICE);
    assert.equal(cells.length, COLUMNS);
    for (const column of cells) assert.ok(column.length === ROWS && column.every(Number.isFinite));
  }
});

test('the stretches hold exactly the settings that save the butter', () => {
  const slices = [SLICE, { ...SLICE, out: 0.008, speed: 0.05, rub: 0.8 }, { ...SLICE, size: 0.02, out: 0.002, rub: 0.1 }];
  for (const axis of Object.keys(AXES)) {
    for (const slice of slices) {
      const [low, high] = AXES[axis](slice);
      for (const height of [0.1, 0.47, 0.75, 1.5]) {
        const found = saved(axis, slice, height);
        for (let i = Math.ceil(low * FINE[axis]); i <= high * FINE[axis]; i += 7) {
          const value = i / FINE[axis];
          const up = !butterDown(landing(tip({ ...slice, [axis]: value }), height).turn);
          assert.equal(found.some(([a, b]) => value >= a - 1e-9 && value <= b + 1e-9), up, `${axis} ${height} ${value}`);
        }
      }
    }
  }
});

test('each slider moves in the steps that are tried', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const axis of Object.keys(AXES)) {
    const step = Number(html.match(new RegExp(`id="${axis}"[^>]* step="([\\d.]+)"`))[1]);
    assert.ok(Math.abs(step * FINE[axis] - 100) < 1e-9, axis);
  }
});

test('the stretches at 75 cm are those in the README', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const said = (axis) => savedText(axis, saved(axis, SLICE, 0.75), AXES[axis](SLICE), 0.75);
  const [, least, most] = said('out').match(/middle ([\d.]+) to ([\d.]+) cm/);
  assert.ok(readme.includes(`its middle ${least} to ${most} cm past the edge`), said('out'));
  assert.ok(readme.includes(`a push of at least ${said('speed').match(/at least (\d+)/)[1]} cm/s`), said('speed'));
});

test('a slice on the map never hangs out past what the sliders allow', () => {
  for (const out of [0.001, 0.02, 0.08]) {
    const slice = { ...SLICE, size: 0.2, out };
    assert.ok(out <= 0.4 * valueOf('size', slice, 0) + 1e-12);
  }
});

test('a spot on the picture is the fall it stands for', () => {
  for (const axis of Object.keys(AXES)) {
    const value = valueOf(axis, SLICE, 30);
    const spot = offMap(axis, SLICE, ...onMap(axis, SLICE, value, 0.75));
    assert.ok(Math.abs(spot.value - value) < 1e-9 && Math.abs(spot.height - 0.75) < 1e-9);
  }
  assert.deepEqual(offMap('speed', SLICE, MAP.width, -9), { value: 2, height: 3 });
});

test('the colour tells the side, and fades where it was close', () => {
  const at = (angle) => shade((angle * Math.PI) / 180);
  assert.deepEqual([at(0).down, at(180).down, at(360).down], [false, true, false]);
  assert.ok(at(95).strength < at(120).strength && at(85).strength < at(60).strength);
});

test('bands narrower than a column are not missed', () => {
  const short = { size: 0.02, out: 0.002, speed: 0.01, rub: 0.1 };
  assert.ok(butterDown(landing(tip(short), 0.47).turn));
  assert.ok(!saved('speed', short, 0.47).some(([a, b]) => a <= 0.01 && b >= 0.01));
  const slice = { size: 0.1, out: 0.008, speed: 0.05, rub: 0.8 };
  assert.ok(butterDown(landing(tip({ ...slice, size: 0.025 }), 1.5).turn));
  assert.ok(!saved('size', slice, 1.5).some(([a, b]) => a <= 0.025 && b >= 0.025));
});

test('the limits that are told are safe to set', () => {
  for (const axis of Object.keys(AXES)) {
    for (const height of [0.45, 0.6, 0.75, 1.1, 1.5]) {
      const words = savedText(axis, saved(axis, SLICE, height), AXES[axis](SLICE), height);
      for (const [number] of words.replace(/^From \d+ cm/, '').matchAll(/\d+(\.\d+)?/g)) {
        assert.ok(!butterDown(landing(tip({ ...SLICE, [axis]: number / 100 }), height).turn), `${words} ${number}`);
      }
    }
  }
});

test('the colour under a spot is the side that the spot gives', () => {
  for (const axis of Object.keys(AXES)) {
    const cells = [];
    let fill = '';
    const ctx = new Proxy({}, {
      get: (_, name) => (...args) => { if (name === 'fillRect') cells.push([fill, ...args]); },
      set: (_, name, value) => { if (name === 'fillStyle') fill = value; return true; },
    });
    drawMap(ctx, { axis, slice: SLICE, height: 0.75, cells: chart(axis, SLICE) }, COLOURS.light);
    for (const column of [0, 7, 40, COLUMNS - 1]) {
      for (const row of [0, 9, 10, 11, 74, 150, ROWS - 2]) {
        const [x, y] = onMap(axis, SLICE, valueOf(axis, SLICE, column), heightOf(row));
        const [colour] = cells.findLast(([, left, top, wide, high]) => x >= left && x < left + wide && y >= top && y < top + high);
        const down = butterDown(landing(tip({ ...SLICE, [axis]: valueOf(axis, SLICE, column) }), heightOf(row)).turn);
        const [, red, blue] = colour.match(/rgb\((\d+),\d+,(\d+)\)/).map(Number);
        assert.equal(red > blue, down, `${axis} ${column} ${row}`);
      }
    }
  }
});

test('a column reaches half way to its neighbours on both sides', () => {
  const lefts = [];
  const ctx = new Proxy({}, { get: (_, name) => (...args) => { if (name === 'fillRect' && args[2] < 20) lefts.push(args); }, set: () => true });
  drawMap(ctx, { axis: 'speed', slice: SLICE, height: 0.75, cells: chart('speed', SLICE) }, COLOURS.light);
  for (const column of [1, 40]) {
    const [x] = onMap('speed', SLICE, valueOf('speed', SLICE, column), 1);
    const [left, , wide] = lefts[column * ROWS];
    assert.ok(Math.abs(left + wide / 2 - x) < 0.5, `${left} ${wide} ${x}`);
  }
});
