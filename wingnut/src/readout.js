// Words and numbers for the page.

import { polhode, level, unitMomentum } from './sphere.js';

const ORDINAL = ['smallest', 'middle', 'largest'];

export function formatSeconds(s) {
  if (!Number.isFinite(s)) return 'never';
  if (s >= 100) return `${Math.round(s)} s`;
  if (s >= 10) return `${s.toFixed(1)} s`;
  return `${s.toFixed(2)} s`;
}

export function formatDegrees(d) {
  if (d >= 9.95) return `${Math.round(d)}°`;
  if (d >= 0.995) return `${d.toFixed(1).replace(/\.0$/, '')}°`;
  if (d >= 0.0995) return `${d.toFixed(2).replace(/0$/, '')}°`;
  return `${d.toFixed(3).replace(/0$/, '')}°`;
}

export function formatRate(revs) {
  return `${Number.isInteger(revs) ? revs : revs.toFixed(1)} turn${revs === 1 ? '' : 's'} a second`;
}

export function momentsText(moments) {
  const base = moments[0];
  return moments.map((m, i) => (i === 0 ? '1' : (m / base).toFixed(2))).join(' : ');
}

export function axisLabel(body, k) {
  return `${body.names[k]} (${ORDINAL[k]} moment)`;
}

// The one-paragraph story of the spin the page has just launched.
// `lossy` is 'draining' while energy drains, 'drained' once the drain has
// been turned off again, and false for a spin that has never lost any.
export function spinSentence(body, axis, wobbleDeg, small, period, lossy = false) {
  const name = body.name;
  const about = `about its ${ORDINAL[axis]} axis (${body.names[axis]})`;
  const tilt = formatDegrees(wobbleDeg);
  const flips = period.around !== axis;
  if (lossy === 'drained') {
    return `The ${name} was spun ${about} and has lost energy since; the drain is off now, and the readouts below describe the spin as it is now.`;
  }
  if (lossy && wobbleDeg > 0 && (axis === 1 || flips || !Number.isFinite(period.period))) {
    return `Spun ${about} and tipped ${tilt} off it, the ${name} turns over at changing intervals while energy drains, until the drain has carried it to the axis of largest moment.`;
  }
  if (!Number.isFinite(period.period)) {
    if (wobbleDeg > 0) {
      return `Spun ${about} and tipped ${tilt} off it, exactly onto the separatrix, the ${name} is on a knife edge: in theory it turns over at most once and then creeps toward an end of the middle axis for ever. In practice the slightest disturbance, even rounding in the arithmetic, keeps it flipping, at long and uneven intervals.`;
    }
    return `Spun exactly ${about}, the ${name} would in theory never turn over: it is balanced on a knife edge, and the slightest disturbance, even rounding in the arithmetic, sets it flipping.`;
  }
  if (axis === 1) {
    return `Spun ${about}, the ${name} cannot keep its spin. A tilt of ${tilt} off that axis soon starts doubling every ${formatSeconds(
      Math.LN2 / small.lambda,
    )} until the ${name} has turned itself upside down, and it goes on turning over every ${formatSeconds(
      period.period / 2,
    )}: over, back, over again.${lossy ? '' : ' Nothing pushes it: its energy and angular momentum stay fixed throughout.'}`;
  }
  if (flips) {
    return `Spun ${about} but tipped ${tilt} off it, the ${name} is past the edge of the stable spin: it tumbles end over end, turning upside down every ${formatSeconds(
      period.period / 2,
    )}. Make the tilt smaller to keep it steady.`;
  }
  if (lossy && axis === 2) {
    return `Spun ${about}, the ${name} keeps its spin, and the energy drain only settles a tilt of ${tilt} back onto that axis.`;
  }
  if (lossy) {
    return `Spun ${about}, the ${name} would keep its spin if nothing drained its energy: a tilt of ${tilt} would only circle round that axis, ${circles(period)} as seen from the ${name} itself.`;
  }
  return `Spun ${about}, the ${name} keeps its spin. A tilt of ${tilt} only circles round that axis, ${circles(period)} as seen from the ${name} itself, and never grows.`;
}

// How often a tilt of this size circles the axis: once per period of the
// body-frame motion, which for a small tilt tends to the linearised rate.
function circles(period) {
  return `${(1 / period.period).toFixed(1)} times a second`;
}

// The path the angular momentum takes over the body, as the momentum sphere
// draws it.
export function pathText(axis, period) {
  if (!Number.isFinite(period.period)) return 'the separatrix itself, or it rests at an end of the middle axis: a balance that cannot last';
  const round = `round the axis of ${ORDINAL[period.around]} moment`;
  if (period.around === axis) return `a loop that stays ${round}: the spin holds`;
  return `a wide loop ${round}, passing near both ends of the ${ORDINAL[axis]} axis it started near`;
}

export function pickedText(body, axis, angleDeg) {
  return `Started from the point picked on the sphere, ${formatDegrees(angleDeg)} off the ${ORDINAL[axis]} axis (${body.names[axis]}).`;
}

// The largest share of the whole spin that lies along `axis` anywhere on the
// loop the angular momentum is following now.
export function reachAlong(I, w, axis) {
  const h = level(I, unitMomentum(I, w));
  let most = 0;
  for (const pts of polhode(I, h, 180).loops) {
    for (const u of pts) {
      const v = [u[0] / I[0], u[1] / I[1], u[2] / I[2]];
      most = Math.max(most, Math.abs(v[axis]) / Math.hypot(...v));
    }
  }
  return most;
}

// What the spin is doing now, after energy has drained.
export function drainingPathText(axis, now) {
  if (!Number.isFinite(now.period)) return 'now on the separatrix, crossing from one side to the other';
  return `now a loop round the axis of ${ORDINAL[now.around]} moment${now.around === axis ? ', the axis it was spun about' : ''}`;
}

// Flips are counted only after a swing of 30% of the spin along the launch
// axis (spin.js advance), so a loop that never reaches that has no more
// after the one a swing already under way will finish (`armed`).
export function drainingFlipText(I, axis, now, w, draining, armed = false) {
  if (now.around === axis) return 'not now';
  if (Number.isFinite(now.period) && reachAlong(I, w, axis) < 0.3) {
    if (armed) return 'perhaps once more, to finish a swing under way, then no longer';
    return `no longer: it now spins about the axis of ${ORDINAL[now.around]} moment`;
  }
  if (!Number.isFinite(now.period)) return draining ? 'at changing intervals while energy drains' : 'at most once more';
  return `every ${formatSeconds(now.period / 2)}${draining ? ' for now, changing as energy drains' : ''}`;
}

export function lossText(gamma) {
  return gamma > 0 ? `${gamma.toFixed(2)} per second` : 'none';
}

// Said once energy has been drained from a spin.
export function lossSentence(body, energyShare, draining = true) {
  if (!draining) {
    return `The drain is off now. The ${body.name} keeps the ${Math.round(
      100 * energyShare,
    )}% of its starting energy it has left, and its angular momentum, so it follows one loop on the momentum sphere again.`;
  }
  return `Energy is draining out of the ${body.name} while its angular momentum stays the same, ${Math.round(
    100 * energyShare,
  )}% of the starting energy left. For a fixed angular momentum the spin about the axis of largest moment has the least energy, so that is where the spin ends up, unless it was spun exactly about one of the other two axes, where nothing tips it off. Even a spin about the axis of smallest moment, steady without the drain, wanders off and ends up end over end. The first American satellite, Explorer 1, was launched in 1958 spinning about its long axis, the axis of smallest moment; its flexible whip antennas drained energy, and soon after launch it was tumbling end over end.`;
}

export function growthText(axis, small, period, lossy = false) {
  if (lossy === 'drained') return 'changed as energy drained: see the path the momentum follows now';
  if (lossy && axis === 0) return 'grows as energy drains: without the drain it would only circle the axis';
  if (lossy && axis === 2) return 'shrinks as energy drains';
  if (lossy) return 'grows, while energy drains';
  if (!small.grows && period.around !== axis) return 'too large to stay small: it is past the edge of the steady spin';
  if (small.grows) return `once it starts growing, doubles every ${formatSeconds(Math.LN2 / small.lambda)}`;
  return `circles the axis ${circles(period)}, never growing`;
}

export function flipText(axis, period) {
  if (!Number.isFinite(period.period)) return 'at most once, in theory; it is balanced on a knife edge';
  if (period.around === axis) return 'does not turn over';
  return `every ${formatSeconds(period.period / 2)}`;
}

export function seenText(count, gap, predicted) {
  if (count === 0) return 'none yet';
  const n = `${count} flip${count === 1 ? '' : 's'}`;
  if (gap === null || !Number.isFinite(predicted)) return gap === null ? n : `${n}, every ${formatSeconds(gap)} on average`;
  const off = Math.abs(gap - predicted) / predicted;
  return `${n}, every ${formatSeconds(gap)} on average (${off < 0.005 ? 'as predicted' : `${(100 * off).toFixed(1)}% off the prediction`})`;
}

export function driftText(drift) {
  if (!(drift > 0)) return 'exactly';
  const p = Math.max(1, Math.floor(-Math.log10(drift)));
  return `to 1 part in 10^${p}`.replace(/10\^(\d+)/, (m, d) => `10${[...d].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`);
}
