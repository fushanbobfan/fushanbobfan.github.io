import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, drawRace, raceLength } from '../src/race-draw.js';
import { race } from '../src/race.js';
import { CRAFTS } from '../src/sail.js';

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

test('times read as minutes and seconds', () => {
  assert.equal(clock(42.4), '42 s');
  assert.equal(clock(125), '2 min 05 s');
  assert.equal(clock(Infinity), '—');
});

test('the race runs until the slowest boat that can finish has finished', () => {
  const boats = [
    { race: { time: 300 } }, { race: { time: Infinity } }, { race: { time: 420 } },
  ];
  assert.equal(raceLength(boats), 420);
  assert.equal(raceLength([{ race: { time: Infinity } }]), 0);
});

test('the course marks the start and the mark and tells each boat\'s state', () => {
  const W = 5;
  const boats = [35, 46, 61].map((deg, i) => ({
    name: ['pinching', 'best angle', 'sailing free'][i],
    race: race(deg, W, CRAFTS.dinghy, 500),
    colour: ['#a00000', '#00a000', '#0000a0'][i],
  }));
  const t = boats[1].race.time;
  const ctx = recorder();
  drawRace(ctx, 820, 400, { boats, t, upwind: true, distance: 500 }, colours);
  const texts = ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  for (const want of ['mark', 'start', 'Upwind, 500 m to the mark', 'best angle, 46° off the wind']) {
    assert.ok(texts.includes(want), `missing "${want}" in ${texts.join(' | ')}`);
  }
  assert.ok(texts.includes(`there in ${clock(boats[1].race.time)}`));
  // The best boat is home; the others are still on their way.
  assert.equal(texts.filter((x) => x.startsWith('there in')).length, 1);
  assert.equal(texts.filter((x) => x.startsWith('due in')).length, 2);
  // The mark is drawn straight above the start.
  const arcs = ctx.calls.filter((c) => c[0] === 'arc');
  const mark = arcs[0];
  const start = ctx.calls.find((c) => c[0] === 'fillRect');
  assert.equal(mark[1], start[1] + 30);
  assert.ok(mark[2] < start[2]);
});

test('a boat that never finishes does not shrink the course', () => {
  const W = 5;
  const good = race(46, W, CRAFTS.dinghy, 500);
  const draw = (extra) => {
    const ctx = recorder();
    const boats = [{ name: 'best angle', race: good, colour: '#00a000' }, ...extra];
    drawRace(ctx, 820, 400, { boats, t: 0, upwind: true, distance: 500 }, colours);
    const mark = ctx.calls.find((c) => c[0] === 'arc');
    const start = ctx.calls.find((c) => c[0] === 'fillRect');
    return start[2] - mark[2];
  };
  const alone = draw([]);
  const withStuck = draw([{ name: 'square', race: race(90, W, CRAFTS.dinghy, 500), colour: '#0000a0' }]);
  assert.ok(alone > 100);
  assert.equal(withStuck, alone);
});

test('a tall race canvas puts the table under the course', async () => {
  const { raceLayout } = await import('../src/race-draw.js');
  const wide = raceLayout(820, 420);
  assert.ok(wide.tx > wide.area.x + wide.area.w);
  assert.equal(wide.ty, 0);
  const tall = raceLayout(480, 820);
  assert.equal(tall.tx, 20);
  assert.ok(tall.ty >= tall.area.y + tall.area.h);
  // Three rows of the table fit below it.
  assert.ok(tall.ty + 78 + 3 * 92 <= 820);
});
