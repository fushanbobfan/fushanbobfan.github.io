import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatClock, formatSpan, listOf, bunchText, growthText, planText, gapsText, loadsText, recentCalls, waitText, shareText, ruleText, spanText, tradeText,
} from '../src/readout.js';
import { newSim, advance } from '../src/route.js';

const usual = { buses: 4, perMinute: 1.2, board: 5 };

test('the clock starts at seven and runs past midnight', () => {
  assert.equal(formatClock(0), '7:00');
  assert.equal(formatClock(59.9), '7:00');
  assert.equal(formatClock(3 * 3600 + 300), '10:05');
  assert.equal(formatClock(17 * 3600), '0:00');
});

test('spans are in minutes and whole seconds', () => {
  assert.equal(formatSpan(7.6), '8 s');
  assert.equal(formatSpan(59.7), '1 min');
  assert.equal(formatSpan(677), '11 min 17 s');
});

test('bunches are named by the numbers on the buses', () => {
  assert.equal(listOf([1, 2, 3]), '1, 2 and 3');
  assert.equal(bunchText([], 4), 'All 4 buses are running apart.');
  assert.equal(bunchText([[1, 0]], 4), 'Buses 1 and 2 are running together.');
  assert.equal(bunchText([[1, 0], [2, 3]], 4), 'Buses 1 and 2 are running together, and so are 3 and 4.');
  assert.match(bunchText([[1, 0, 2]], 3), /^All 3 buses are running together/);
  assert.match(bunchText([[1, 0]], 2), /^Both buses/);
});

test('the growth sentence gives the feedback, one stop and the doubling', () => {
  const text = growthText(usual);
  assert.match(text, /In the 5 s one person takes to board, 0\.10 more/);
  assert.match(growthText({ ...usual, board: 1.5 }), /^In the 1\.5 s /);
  assert.match(text, /1 min 7 s late/);
  assert.match(text, /doubles every 6\.6 stops/);
});

test('gaps and loads come from the last lap and the buses now', () => {
  const sim = newSim({ ...usual, clockwork: true });
  assert.equal(gapsText(sim), 'no calls yet');
  advance(sim, 9000);
  assert.equal(recentCalls(sim).length, 48);
  assert.equal(gapsText(sim), '11 min 40 s to 11 min 40 s');
  assert.match(loadsText(sim), /^\d+ to \d+ people$/);
  assert.match(planText(sim), /every 11 min 40 s/);
  assert.match(planText(newSim({ buses: 2, perMinute: 2.4, board: 5 })), /^More people/);
});

test('the waiting sentences fit what was measured', () => {
  const base = { meanGap: 600, fair: 300, fromGaps: 300, measured: 310, longest: 0.25, since: 0 };
  assert.match(waitText(null), /^Let the buses run/);
  assert.equal(shareText(null), '');
  assert.match(waitText(base), /^Since 7:00 .* 5 min 10 s on average, about what/);
  assert.match(waitText({ ...base, measured: 290 }), /4 min 50 s on average, no more/);
  assert.match(waitText({ ...base, measured: 420, since: null }), /^Over the last two hours .* longer than/);
  assert.match(waitText({ ...base, measured: 1140 }), /3\.8 times as long/);
  assert.match(shareText(base), /took up 25 of every 100 minutes, so people were spread/);
  assert.match(shareText({ ...base, longest: 0.9, fromGaps: 1100, measured: 1140 }), /most likely landed in one of those\.$/);
  assert.match(shareText({ ...base, measured: 900 }), /leaving people behind/);
});

test('the rule and its trade are put in minutes', () => {
  const plan = { gap: 600 };
  assert.match(ruleText({ share: 0, controls: 12 }, plan), /^No bus is held/);
  assert.match(ruleText({ share: 0.9, controls: 4 }, plan), /any of the 4 control stops until 9 min after/);
  assert.match(ruleText({ share: 1, controls: 1 }, plan), /leave the control stop until 10 min after/);
  assert.match(ruleText({ share: 1, controls: 12 }, plan), /leave any stop until/);
  assert.equal(tradeText(null, { wait: 1, ride: 1 }), '');
  const alone = { wait: 1200, ride: 720 };
  assert.match(tradeText(alone, { wait: 400, ride: 840 }), /13 min 20 s shorter .* 2 min longer, so door to door people are 11 min 20 s better off/);
  assert.match(tradeText(alone, { wait: 1300, ride: 840 }), /1 min 40 s longer .* 2 min longer, so door to door people are 3 min 40 s worse off/);
  assert.match(tradeText(alone, { wait: 1100, ride: 820 }), /about the same/);
});

test('the comparison says what it covers', () => {
  const at = (time, ruleSince, share) => spanText({ time, ruleSince, settings: { share } });
  assert.match(at(1800, 0, 1), /since 7:00$/);
  assert.match(at(9000, 0, 0), /over the last hour$/);
  assert.match(at(9000, 7200, 1), /since the rule was set at 9:00$/);
  assert.match(at(9000, 7200, 0), /over the last hour$/);
  assert.match(at(12000, 7200, 1), /over the last hour$/);
});
