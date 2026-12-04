import { DEG, bestVmg } from './sail.js';

const KNOT = 0.514444;

const round = (x, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
};

const deg = (rad) => round(rad / DEG);

export function speedText(v) {
  const knots = v / KNOT;
  return `${round(v, 1)} m/s (${round(knots, knots < 10 ? 1 : 0)} knots)`;
}

export function forceText(n) {
  if (n >= 1000) return `${round(n / 1000, 1)} kN`;
  return `${round(n, n < 10 ? 1 : 0)} N`;
}

// Where the boat points, in the words a sailor would use.
export function pointOfSail(headingDeg, noGo) {
  if (noGo !== null && headingDeg < noGo) return 'in the no-go zone';
  if (headingDeg < 60) return 'close-hauled';
  if (headingDeg < 80) return 'on a close reach';
  if (headingDeg <= 100) return 'on a beam reach';
  if (headingDeg < 160) return 'on a broad reach';
  return 'running before the wind';
}

// One paragraph on the boat now on screen.
// `noGo` is the edge of the no-go zone in degrees, null when no heading
// moves the craft at all, or undefined while it is still being worked out.
export function story(craft, W, headingDeg, state, noGo) {
  const drag = craft.keel === Infinity ? 'the friction of its runners' : 'the drag of the water as the boat slips sideways';
  if (noGo === null && state.speed === 0) {
    return `${craft.label} in a ${speedText(W)} wind cannot move on any heading: `
      + `the wind is too light for its sail to beat ${drag}.`;
  }
  const where = state.speed === 0 ? 'in the no-go zone' : pointOfSail(headingDeg, null);
  const lead = `${craft.label}, ${headingDeg}° off a ${speedText(W)} wind, ${where}`;
  if (state.speed === 0) {
    return `${lead}. However the sail is trimmed, the forward push it gets from the wind here `
      + `is too small to beat ${drag}. `
      + (typeof noGo === 'number' ? `It has to bear away to at least ${noGo}° off the wind.` : 'It has to bear away from the wind.');
  }
  const times = state.speed / W;
  const pace = times >= 1.05 ? `${round(times, 1)} times the speed of the wind`
    : times > 0.95 ? 'about as fast as the wind' : `${round(times * 100)}% of the speed of the wind`;
  const felt = Math.abs(state.apparent - W) < 0.05 * W ? 'as strong as' : state.apparent > W ? 'stronger than' : 'weaker than';
  const sheet = deg(state.sheet);
  const sideways = state.side > 0
    ? ` and ${forceText(state.side)} sideways, which the ${craft.keel === Infinity ? 'runners resist' : 'keel resists'}`
    : '';
  return `${lead}, settles at ${speedText(state.speed)}, ${pace}. `
    + `On board the wind feels ${felt} the true wind and comes from ${deg(state.gamma)}° off the bow, `
    + `${headingDeg - deg(state.gamma) > 2 ? `${headingDeg - deg(state.gamma)}° further forward than the true wind` : 'the same direction as the true wind'}. `
    + `With the boom ${sheet}° out from the centreline the sail meets it at ${deg(state.alpha)}°, `
    + `and pushes the boat ${forceText(state.drive)} forward${sideways}.`;
}

// One paragraph on the polar diagram now on screen.
export function polarText(craft, W, points, noGo) {
  if (noGo === null) return `In a ${speedText(W)} wind ${craft.label.toLowerCase()} stands still on every heading.`;
  const { up, down } = bestVmg(points);
  const fastest = points.reduce((a, b) => (b.speed > a.speed ? b : a));
  const run = points[points.length - 1];
  const parts = [];
  parts.push(`${craft.label} cannot sail closer than ${noGo}° to the wind.`);
  parts.push(`It is fastest ${fastest.deg}° off the wind, at ${speedText(fastest.speed)}${
    fastest.speed > W ? `, ${round(fastest.speed / W, 1)} times the wind` : ''}.`);
  if (up.deg === null) {
    parts.push('It cannot make any progress upwind: on every heading it can sail, the wind carries it further away.');
  } else {
    parts.push(`To get upwind it zigzags at about ${up.deg}° to the wind, making ${speedText(up.vmg)} of progress straight into it.`);
  }
  if (down.deg < 175 && down.vmg > 1.05 * run.speed) {
    parts.push(`Downwind it gets there sooner by gybing at ${down.deg}° than by running straight: `
      + `${speedText(down.vmg)} of progress against ${speedText(run.speed)}`
      + `${down.vmg > W ? ', faster than the wind itself' : ''}.`);
  } else {
    parts.push(`Downwind it does about as well running straight before the wind, at ${speedText(run.speed)}.`);
  }
  return parts.join(' ');
}

// One paragraph on a race to a mark. `boats` = [{ name, race }] with the boat
// at the best angle in the middle; `upwind` says where the mark is.
export function raceText(boats, upwind, clock) {
  if (boats.length === 0) {
    return upwind ? 'This craft cannot make any progress upwind in this wind, so it never reaches the mark.'
      : 'This craft cannot move in this wind.';
  }
  const best = boats[1].race;
  const parts = [`At its best angle, ${best.deg}° off the wind, the boat reaches the mark in ${clock(best.time)}, `
    + `sailing at ${speedText(best.speed)} and closing on the mark at ${speedText(best.vmg)}.`];
  for (const b of [boats[0], boats[2]]) {
    const r = b.race;
    if (r.deg === best.deg) continue;
    const pace = r.speed > best.speed ? 'faster through the water' : 'slower through the water';
    const route = Math.abs(r.deg - (upwind ? 0 : 180)) > Math.abs(best.deg - (upwind ? 0 : 180))
      ? 'zigzags further out' : 'takes a shorter course';
    const late = Number.isFinite(r.time) ? `arrives ${clock(r.time - best.time)} later` : 'never gets there';
    parts.push(`${b.name[0].toUpperCase()}${b.name.slice(1)} at ${r.deg}°, it is ${pace} but ${route}, and ${late}.`);
  }
  return parts.join(' ');
}
