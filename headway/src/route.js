// Buses going round a loop of stops. Every bus calls at every stop, opens its
// doors, lets people off, then takes people on one at a time until nobody is
// waiting or it is full. Buses never hold back for each other: two at the same
// stop share the people there, and either may leave first.
//
// With a holding rule, a bus that is ready to leave one of the control stops
// too soon after the bus before it waits there, doors open, until the rule's
// share of the timetable's gap has passed since that bus left.
//
// Time runs from event to event, so the result does not depend on how often
// the page draws. All times are in seconds.

import { riderStream, LONGEST_RIDE } from './riders.js';
import { STOPS, DOORS, CAPACITY, timetable } from './timetable.js';

const HISTORY = 3 * 3600;

export function newSim(settings) {
  const { buses, perMinute, board, clockwork = false, seed = 1, share = 0, controls = STOPS } = settings;
  const plan = timetable({ buses, perMinute, board, clockwork });
  const { lap, gap, riders, drive } = plan;
  const leg = lap / STOPS;
  const sim = {
    settings: { buses, perMinute, board, clockwork, seed, share, controls },
    plan,
    time: 0,
    ruleSince: 0,
    buses: [],
    stops: [],
    arrivals: [],
    boardings: [],
    rides: [],
    holds: [],
  };

  // On the timetable bus 0 leaves stop 0 at time 0 and the rest are spaced
  // evenly ahead of it, so stop s was last left this long ago.
  for (let s = 0; s < STOPS; s++) {
    let since = (gap - ((s * leg) % gap)) % gap;
    if (gap - since < 1e-6) since = 0;
    sim.stops.push({ left: -since, waiting: [], next: null, lastArrival: null, lastBus: null });
  }

  for (let j = 0; j < buses; j++) {
    const legs = (j * gap) / leg;
    const at = Math.ceil(legs - 1e-9);
    const leaves = Math.max(0, (at - legs) * leg);
    const stop = at % STOPS;
    const dwell = DOORS + riders * board;
    const bus = {
      id: j,
      at,
      state: 'driving',
      next: leaves - dwell,
      left: leaves - dwell - drive,
      stalls: [],
      heldFrom: null,
      extra: 0,
      keptUntil: -Infinity,
      aboard: startingLoad(riders, stop, at),
      trail: [],
    };
    if (leaves <= dwell) {
      // Mid-call at the start: its people are already on, and it leaves on time.
      bus.state = 'closing';
      bus.next = leaves;
      bus.aboard = bus.aboard.filter((r) => r.off !== at).concat(cohort(riders, 0, at));
      sim.stops[stop].left = leaves;
      sim.stops[stop].lastArrival = leaves - dwell;
      sim.stops[stop].lastBus = j;
      bus.trail.push({ t: 0, x: at });
    } else {
      bus.trail.push({ t: 0, x: position(sim, bus) });
    }
    sim.buses.push(bus);
  }

  sim.stops.forEach((stop, s) => {
    stop.rider = riderStream({ rate: perMinute / 60, from: stop.left, seed: seed * 1009 + s * 7919, clockwork });
    stop.next = stop.rider();
    if (stop.lastArrival === null) stop.lastArrival = stop.left - DOORS - riders * board;
  });
  return sim;
}

// People already riding who boarded `back` stops before stop number `at`.
function cohort(riders, back, at) {
  const list = [];
  for (let i = 0; i < Math.round(riders); i++) {
    const ride = 1 + (i % LONGEST_RIDE);
    if (ride >= Math.max(1, back)) list.push({ off: at - back + ride });
  }
  return list;
}

function startingLoad(riders, stop, at) {
  const list = [];
  for (let back = 1; back <= LONGEST_RIDE; back++) list.push(...cohort(riders, back, at));
  return list.slice(0, CAPACITY);
}

// Where a bus is, in stops travelled; whole numbers are stops.
export function position(sim, bus, t = sim.time) {
  if (bus.state !== 'driving') return bus.at;
  const { drive } = sim.plan;
  let moving = t - bus.left;
  for (const s of bus.stalls) moving -= Math.max(0, Math.min(t, s.until) - s.from);
  return bus.at - 1 + Math.min(1, Math.max(0, moving / drive));
}

function fillStop(stop, t) {
  while (stop.next.at <= t) {
    stop.waiting.push(stop.next);
    stop.next = stop.rider();
  }
}

export function waitingAt(sim, s) {
  const stop = sim.stops[s];
  fillStop(stop, sim.time);
  return stop.waiting.length;
}

function arrive(sim, bus) {
  const t = bus.next;
  const s = bus.at % STOPS;
  const stop = sim.stops[s];
  bus.state = 'doors';
  bus.next = t + DOORS;
  bus.stalls = [];
  for (const r of bus.aboard) if (r.off === bus.at && r.on !== undefined) sim.rides.push({ t, time: t - r.on });
  bus.aboard = bus.aboard.filter((r) => r.off !== bus.at);
  bus.trail.push({ t, x: bus.at });
  // Since when nobody had been at the stop to take people on.
  const standing = sim.buses.some((b) => b !== bus && b.state !== 'driving' && b.at % STOPS === s);
  const empty = standing ? t : stop.left;
  sim.arrivals.push({ t, stop: s, bus: bus.id, gap: t - stop.lastArrival, empty, load: bus.aboard.length });
  stop.lastArrival = t;
  stop.lastBus = bus.id;
}

export const isControl = ({ share, controls }, s) => share > 0 && s % (STOPS / controls) === 0;

// The earliest a bus may leave stop s under the holding rule.
function releaseTime(sim, s) {
  const { share } = sim.settings;
  return isControl(sim.settings, s) ? sim.stops[s].left + share * sim.plan.gap : -Infinity;
}

// Bring the rule in, change it or drop it while the buses run. A bus being
// held thinks again at once.
export function setRule(sim, { share, controls }) {
  if (share === sim.settings.share && controls === sim.settings.controls) return;
  sim.ruleSince = sim.time;
  Object.assign(sim.settings, { share, controls });
  for (const bus of sim.buses) if (bus.state === 'held') bus.next = sim.time;
}

function boardOrLeave(sim, bus) {
  const t = bus.next;
  const s = bus.at % STOPS;
  const stop = sim.stops[s];
  if (bus.state !== 'closing') {
    fillStop(stop, t);
    if (stop.waiting.length && bus.aboard.length < CAPACITY) {
      const rider = stop.waiting.shift();
      bus.state = 'boarding';
      bus.next = t + sim.settings.board;
      bus.aboard.push({ off: bus.at + rider.ride, on: t });
      sim.boardings.push({ t, stop: s, bus: bus.id, wait: t - rider.at, ride: rider.ride });
      return;
    }
    const until = Math.max(releaseTime(sim, s) + bus.extra, bus.keptUntil);
    if (until > t + 1e-6) {
      // Look again when the time is up, or when somebody turns up first.
      if (bus.heldFrom === null) bus.heldFrom = t;
      bus.state = 'held';
      bus.next = bus.aboard.length < CAPACITY ? Math.min(until, stop.next.at) : until;
      return;
    }
  }
  if (bus.heldFrom !== null) sim.holds.push({ t, stop: s, bus: bus.id, time: t - bus.heldFrom });
  bus.heldFrom = null;
  bus.extra = 0;
  bus.keptUntil = -Infinity;
  stop.left = t;
  bus.state = 'driving';
  bus.left = t;
  bus.at += 1;
  bus.next = t + sim.plan.drive;
  bus.trail.push({ t, x: bus.at - 1 });
}

export function advance(sim, seconds) {
  const until = sim.time + seconds;
  for (;;) {
    let bus = sim.buses[0];
    for (const b of sim.buses) if (b.next < bus.next) bus = b;
    if (bus.next > until) break;
    sim.time = Math.max(sim.time, bus.next);
    if (bus.state === 'driving') arrive(sim, bus);
    else boardOrLeave(sim, bus);
  }
  sim.time = until;
  forget(sim, until - HISTORY);
  return sim;
}

function forget(sim, before) {
  for (const key of ['arrivals', 'boardings', 'rides', 'holds']) {
    const list = sim[key];
    let n = 0;
    while (n < list.length && list[n].t < before) n++;
    if (n > 2000 || n === list.length) list.splice(0, n);
  }
  for (const bus of sim.buses) {
    let n = 0;
    while (n + 1 < bus.trail.length && bus.trail[n + 1].t < before) n++;
    if (n) bus.trail.splice(0, n);
  }
}

// Hold a bus where it is for a while: at a red light if it is between stops,
// at the kerb if it is at one.
export function delay(sim, id, seconds) {
  const bus = sim.buses[id];
  if (bus.state === 'driving') {
    const x = position(sim, bus);
    const last = bus.stalls.at(-1);
    if (last && last.until > sim.time) last.until += seconds;
    else bus.stalls.push({ from: sim.time, until: sim.time + seconds });
    const { from, until } = bus.stalls.at(-1);
    bus.trail = bus.trail.filter((p) => p.t <= from);
    if (bus.trail.at(-1).t < from) bus.trail.push({ t: from, x });
    bus.trail.push({ t: until, x });
  } else if (bus.state === 'closing') {
    // Kept at its first stop past its time: it looks for people again.
    bus.state = 'boarding';
  } else if (bus.state === 'held') {
    // On top of what the rule asks, and for that long whatever becomes of the
    // rule. People can still get on.
    bus.extra += seconds;
    bus.keptUntil = Math.max(sim.time, bus.keptUntil) + seconds;
    return;
  }
  bus.next += seconds;
}

// Buses less than `near` of a stop-to-stop leg apart count as running
// together. Returns groups of ids, each from the leading bus backwards.
export function bunches(sim, near = 0.75) {
  const spots = sim.buses
    .map((bus) => ({ id: bus.id, x: position(sim, bus) % STOPS }))
    .sort((a, b) => b.x - a.x);
  const ahead = (i) => {
    const front = spots[(i + spots.length - 1) % spots.length];
    return (((front.x - spots[i].x) % STOPS) + STOPS) % STOPS;
  };
  const joined = spots.map((_, i) => spots.length > 1 && ahead(i) < near);
  if (joined.every(Boolean)) return [spots.map((p) => p.id)];
  const groups = [];
  const first = joined.indexOf(false);
  for (let k = 0; k < spots.length; k++) {
    const i = (first + k) % spots.length;
    if (joined[i]) groups.at(-1).push(spots[i].id);
    else groups.push([spots[i].id]);
  }
  return groups.filter((g) => g.length > 1);
}
