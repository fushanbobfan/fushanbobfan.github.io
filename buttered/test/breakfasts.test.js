import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { butterDown, landing, tip } from '../src/fall.js';
import { MANY, breakfasts, knocks, rowFor, shares } from '../src/breakfasts.js';
import { ROWS, heightOf } from '../src/map.js';
import { COLOURS } from '../src/draw.js';
import { TABLE, drawTable, onGraph } from '../src/table.js';

const SETTING = { size: 0.1, hardest: 0.5, seed: 1 };

test('the knocks stay within what is said of them and fill it evenly', () => {
  const all = [1, 2, 3, 4, 5].flatMap((seed) => knocks({ ...SETTING, seed }));
  for (const [name, low, high] of [['out', 0.001, 0.04], ['speed', 0, 0.5], ['rub', 0.15, 0.5]]) {
    const values = all.map((slice) => slice[name]);
    assert.ok(Math.min(...values) >= low && Math.max(...values) <= high);
    const mean = values.reduce((a, b) => a + b) / values.length;
    assert.ok(Math.abs((mean - low) / (high - low) - 0.5) < 0.04, `${name} ${mean}`);
  }
});

test('the same seed serves the same breakfasts, another seed others', () => {
  assert.deepEqual(knocks(SETTING), knocks(SETTING));
  assert.notDeepEqual(knocks(SETTING), knocks({ ...SETTING, seed: 2 }));
});

test('each slice lands as it would alone', () => {
  const sides = breakfasts(SETTING);
  knocks(SETTING).slice(0, 40).forEach((slice, i) => {
    for (const row of [4, 37, 99]) {
      const { turn } = landing(tip(slice), heightOf(row));
      if (Math.abs(Math.cos(turn)) > 0.01) assert.equal(sides[i][row], butterDown(turn));
    }
  });
});

test('the shares are those that the page and the README state', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const mean = (hardest) => [1, 2, 3, 4, 5].reduce((sum, seed) => sum + shares(breakfasts({ ...SETTING, hardest, seed }))[rowFor(0.75)], 0) / 5;
  const [none, half, two] = [0, 0.5, 2].map(mean);
  for (const [words, share] of [['none', none], ['50 cm/s', half], ['2 m/s', two]]) assert.ok(readme.includes(`| ${words} | ${Math.round(share * 100)}% |`), `${words} ${share}`);
  // "some six in seven", "a little more than half", "less than a third", "every one"
  assert.ok(Math.abs(half - 6 / 7) < 0.02 && none > 0.5 && none < 0.58 && two > 0.27 && two < 1 / 3);
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(shares(breakfasts({ size: 0.2, hardest: 0, seed }))[rowFor(0.75)], 1);
});

test('the count is for the height that is set, to the centimetre', () => {
  for (const [size, height] of [[0.02, 0.05], [0.1, 0.75], [0.1, 1.11]]) {
    const setting = { ...SETTING, size };
    const alone = knocks(setting).filter((slice) => butterDown(landing(tip(slice), height).turn)).length;
    const counted = breakfasts(setting).filter((side) => side[rowFor(height)]).length;
    assert.ok(Math.abs(alone - counted) <= 1, `${size} ${height}: ${alone} ${counted}`);
  }
});

test('a height finds its row', () => {
  for (let row = 0; row < ROWS; row += 1) assert.equal(rowFor(heightOf(row)), row);
  assert.equal(rowFor(0), 0);
  assert.equal(rowFor(9), ROWS - 1);
});

test('the picture shows as many yellow slices as the tally counts', () => {
  const sides = breakfasts(SETTING);
  const row = rowFor(0.75);
  let fill = '';
  const squares = [];
  const ctx = new Proxy({}, {
    get: (_, name) => (...args) => { if (name === 'fillRect' && args[2] === TABLE.slices.size - 4) squares.push([fill, ...args]); },
    set: (_, name, value) => { if (name === 'fillStyle') fill = value; return true; },
  });
  drawTable(ctx, { sides, curve: shares(sides), row, height: 0.75 }, COLOURS.light);
  assert.equal(squares.length, MANY);
  assert.equal(squares.filter(([colour]) => colour === COLOURS.light.butter).length, sides.filter((side) => side[row]).length);
  assert.ok(squares.every(([, x]) => x < onGraph(0, 0)[0] - 60));
});
