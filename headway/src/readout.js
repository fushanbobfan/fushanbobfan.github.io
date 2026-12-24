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
  return `In the ${formatSpan(settings.board)} one person takes to board, ${k.toFixed(2)} more turn up at that stop. ` +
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
