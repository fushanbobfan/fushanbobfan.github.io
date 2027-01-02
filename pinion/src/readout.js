const round = (value, places) => String(Number(value.toFixed(places)));
const percent = (share) => `${Math.round(share * 100)}%`;

export const even = ({ least, most }) => most - least < 0.0005;

// The slowest and the fastest moment, and how many pairs of teeth touch on average.
export function summary(turns) {
  const speeds = turns.map((turn) => turn.speed).filter((speed) => speed !== null);
  return {
    least: Math.min(...speeds),
    most: Math.max(...speeds),
    pairs: turns.reduce((sum, { count }) => sum + count, 0) / turns.length,
  };
}

export function speedText(found) {
  if (even(found)) return 'The right wheel turns evenly, without the smallest jerk.';
  const slow = found.least < 0.005 ? 'stops, resting on the end of a tooth,' : `slows to ${percent(found.least)} of its average speed`;
  return `At every tooth the right wheel ${slow} and hurries to ${percent(found.most)}${found.least < 0.005 ? ' of its average speed' : ''}.`;
}

export function touchText({ left, right }, found, loose) {
  const ratio = `One turn of the left wheel makes ${round(left.teeth / right.teeth, 3)} turns of the right one.`;
  const pairs = found.pairs > 1.004
    ? `On average ${found.pairs.toFixed(2)} pairs of teeth touch, so the next pair takes over before the last one lets go.`
    : 'Only one pair of teeth touches at a time.';
  return `${ratio} ${pairs} Turned by hand, the right wheel rattles by ${loose.toFixed(1)} mm.`;
}
