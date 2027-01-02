const round = (value, places) => String(Number(value.toFixed(places)));
const percent = (share) => `${Math.round(share * 100)}%`;

export const even = ({ least, most }) => most - least < 0.0005;

// The slowest and the fastest moment, and how far the right wheel drops back (in mm at its rim)
// when a tooth lets go before the next one has hold.
export function summary({ right }, turns) {
  const usual = right.step / turns.length;
  const speeds = turns.map((turn) => turn.speed).filter((speed) => speed !== null);
  const drops = turns.map(({ pushed }, n) => {
    const next = n + 1 < turns.length ? turns[n + 1].pushed : turns[0].pushed + right.step;
    return next < pushed ? (pushed + usual - next) * right.pitch : 0;
  });
  return {
    least: Math.min(...speeds),
    most: Math.max(...speeds),
    drop: Math.max(0, ...drops),
    pairs: turns.reduce((sum, { count }) => sum + count, 0) / turns.length,
  };
}

export function speedText(found) {
  if (even(found)) return 'The right wheel turns evenly, without the smallest jerk.';
  const words = `At every tooth the right wheel slows to ${percent(found.least)} of its average speed and hurries to ${percent(found.most)}`;
  return found.drop > 0.05 ? `${words}, and once it even drops back, by ${found.drop.toFixed(1)} mm.` : `${words}.`;
}

export function touchText({ left, right }, found, loose) {
  const ratio = `One turn of the left wheel makes ${round(left.teeth / right.teeth, 3)} turns of the right one.`;
  const pairs = found.pairs > 1.004
    ? `On average ${found.pairs.toFixed(2)} pairs of teeth touch, so the next pair takes over before the last one lets go.`
    : 'Only one pair of teeth touches at a time.';
  return `${ratio} ${pairs} Turned by hand, the right wheel rattles by ${loose.toFixed(1)} mm.`;
}
