// The page's numbers and sentences.

import { STOPS, feedback, growthPerStop, stopsToDouble } from './timetable.js';

const START = 7 * 3600;

export function formatClock(t) {
  const minutes = Math.floor((START + t) / 60 + 1e-9);
  const h = Math.floor(minutes / 60) % 24;
  return `${h}:${String(minutes % 60).padStart(2, '0')}`;
}

export function formatSpan(seconds) {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
}

export function listOf(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export function bunchText(groups, buses) {
  if (!groups.length) return `All ${buses} buses are running apart.`;
  if (groups[0].length === buses) {
    return buses === 2
      ? 'Both buses are running together, and the rest of the loop has none.'
      : `All ${buses} buses are running together, and the rest of the loop has none.`;
  }
  const named = groups.map((g) => listOf(g.map((id) => id + 1).sort((a, b) => a - b)));
  const rest = named.slice(1).map((n) => `, and so are ${n}`).join('');
  return `Buses ${named[0]} are running together${rest}.`;
}

export function growthText(settings) {
  const k = feedback(settings);
  const later = formatSpan(60 * growthPerStop(settings));
  const stops = stopsToDouble(settings);
  return `In the ${settings.board} s one person takes to board, ${k.toFixed(2)} more turn up at that stop. ` +
    `So a bus a minute late at one stop leaves it ${later} late, and with nothing to stop it the delay doubles every ${stops.toFixed(stops < 9.95 ? 1 : 0)} stops.`;
}

export function planText(sim) {
  const { gap, overloaded } = sim.plan;
  if (overloaded) return 'More people turn up than these buses can carry, so some are left behind however the buses run.';
  return `On time, a bus would call at each stop every ${formatSpan(gap)}.`;
}

// The calls of the last lap or so: one for each bus at each stop.
export function recentCalls(sim) {
  return sim.arrivals.slice(-sim.buses.length * STOPS);
}

export function gapsText(sim) {
  const gaps = recentCalls(sim).map((a) => a.gap);
  if (!gaps.length) return 'no calls yet';
  return `${formatSpan(Math.min(...gaps))} to ${formatSpan(Math.max(...gaps))}`;
}

export function loadsText(sim) {
  const loads = sim.buses.map((b) => b.aboard.length);
  return `${Math.min(...loads)} to ${Math.max(...loads)} people`;
}

export function waitText(summary) {
  if (!summary) return 'Let the buses run for a few minutes.';
  const { meanGap, fair, measured, since } = summary;
  const over = since === 0 ? `Since ${formatClock(0)}` : 'Over the last two hours';
  const start = `${over} a bus has come every ${formatSpan(meanGap)} on average, so a wait of about half that, ` +
    `${formatSpan(fair)}, sounds right. The people who got on had waited ${formatSpan(measured)} on average`;
  const ratio = measured / fair;
  if (ratio < 1.01) return `${start}, no more than they could expect.`;
  if (ratio < 1.15) return `${start}, about what they could expect.`;
  if (ratio < 1.75) return `${start}, longer than they could expect.`;
  return `${start}, ${ratio.toFixed(1)} times as long.`;
}

export function shareText(summary) {
  if (!summary) return '';
  const { longest, fair, fromGaps, measured } = summary;
  const share = `The longest quarter of the gaps took up ${Math.round(longest * 100)} of every 100 minutes`;
  const text = longest > 0.5
    ? `${share}, so whoever turned up at a random moment most likely landed in one of those.`
    : `${share}, so people were spread over gaps of every length.`;
  if (measured > 1.3 * fromGaps && measured > 1.3 * fair) return `${text} Full buses leaving people behind made the wait longer still.`;
  return text;
}

export function ruleText({ share, controls }, plan) {
  if (!share) return 'No bus is held. Pick some control stops above to bring the rule in while the buses run.';
  const where = controls === STOPS ? 'any stop' : controls === 1 ? 'the control stop' : `any of the ${controls} control stops`;
  return `No bus may leave ${where} until ${formatSpan(share * plan.gap)} after the bus before it left there.`;
}

// What the comparison covers: the last hour, or less if the rule is younger.
export function spanText(sim) {
  if (sim.ruleSince > 0 && sim.settings.share && sim.time - sim.ruleSince < 3600) {
    return `The same passengers, since the rule was set at ${formatClock(sim.ruleSince)}`;
  }
  return sim.time < 3600 ? `The same passengers, since ${formatClock(0)}` : 'The same passengers, over the last hour';
}

export function tradeText(alone, ruled) {
  if (!alone || !ruled) return '';
  const wait = alone.wait - ruled.wait;
  const ride = ruled.ride - alone.ride;
  const change = (v, more, less) => `${formatSpan(Math.abs(v))} ${v >= 0 ? more : less}`;
  const total = wait - ride;
  const verdict = Math.abs(total) < 30
    ? 'so door to door it comes to about the same.'
    : `so door to door people are ${change(total, 'better', 'worse')} off.`;
  return `Under the rule the average wait is ${change(wait, 'shorter', 'longer')} and the average ride ` +
    `${change(ride, 'longer', 'shorter')}, ${verdict}`;
}
