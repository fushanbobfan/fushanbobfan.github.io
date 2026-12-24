// How long people wait, and why it is longer than half the average gap. Times
// are in seconds.

import { STOPS } from './timetable.js';

export const SPAN = 2 * 3600;

// Someone who turns up at any moment is as likely to land in a gap as it is
// long, and then waits half of it on average: sum(g * g / 2) / sum(g).
export function waitFromGaps(gaps) {
  const total = gaps.reduce((s, g) => s + g, 0);
  return total > 0 ? gaps.reduce((s, g) => s + g * g, 0) / (2 * total) : 0;
}

const mean = (list) => list.reduce((s, v) => s + v, 0) / list.length;

// The last two hours over the whole loop, or null while there is too little.
export function waitSummary(sim) {
  const from = sim.time - SPAN;
  const gaps = sim.arrivals.filter((a) => a.t > from).map((a) => a.gap);
  const waits = sim.boardings.filter((b) => b.t > from).map((b) => b.wait);
  if (gaps.length < STOPS || !waits.length) return null;
  const meanGap = mean(gaps);
  const longest = [...gaps].sort((a, b) => b - a).slice(0, Math.round(gaps.length / 4));
  return {
    meanGap,
    fair: meanGap / 2,
    fromGaps: waitFromGaps(gaps),
    measured: mean(waits),
    // The share of the time taken up by the longest quarter of the gaps.
    longest: longest.reduce((s, g) => s + g, 0) / (meanGap * gaps.length),
    since: from > 0 ? null : 0,
  };
}

// At one stop: the calls of the last two hours, each with the gap before it,
// and everyone who has boarded there, by when they turned up.
export function stopRecord(sim, s, from = sim.time - SPAN) {
  return {
    calls: sim.arrivals.filter((a) => a.stop === s && a.t > from).map(({ t, gap, empty, bus }) => ({ t, gap, empty, bus })),
    people: sim.boardings.filter((b) => b.stop === s && b.t > from).map(({ t, wait }) => ({ came: t - wait, wait })),
  };
}

// The average wait and ride of those who got on and off since `from`, in whole
// seconds, or null while too few have.
export function journey(sim, from = sim.time - 3600) {
  const waits = sim.boardings.filter((b) => b.t > from).map((b) => b.wait);
  const rides = sim.rides.filter((r) => r.t > from).map((r) => r.time);
  if (waits.length < 20 || rides.length < 20) return null;
  return { wait: Math.round(mean(waits)), ride: Math.round(mean(rides)) };
}
