// Words and numbers for the page.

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
export function spinSentence(body, axis, wobbleDeg, small, period) {
  const name = body.name;
  const about = `about its ${ORDINAL[axis]} axis (${body.names[axis]})`;
  const tilt = formatDegrees(wobbleDeg);
  const flips = period.around !== axis;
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
    )}: over, back, over again. Nothing pushes it: its energy and angular momentum stay fixed throughout.`;
  }
  if (flips) {
    return `Spun ${about} but tipped ${tilt} off it, the ${name} is past the edge of the stable spin: it tumbles end over end, turning upside down every ${formatSeconds(
      period.period / 2,
    )}. Make the tilt smaller to keep it steady.`;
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

export function growthText(axis, small, period) {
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
