// Numbers, labels and sentences for the page. No DOM.

export function speed(v) {
  return `${Math.abs(v).toFixed(2)} m/s`;
}

export function percent(x, digits = 1) {
  return `${(100 * x).toFixed(digits)}%`;
}

export function micro(t) {
  return t < 1e-3 ? `${Math.round(t * 1e6)} µs` : `${(t * 1e3).toFixed(1)} ms`;
}

export function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

// If k balls come in at speed v and `out` balls leave together, momentum fixes
// their speed at k v / out, and the energy they carry is then k / out of what
// came in. Only out = k gets both right.
export function whyTable(n, k) {
  const rows = [];
  for (let out = 1; out <= n; out++) {
    const ratio = k / out;
    let verdict = 'keeps momentum and energy';
    if (out < k) verdict = 'would make energy out of nothing';
    else if (out > k) verdict = `would lose ${percent(1 - ratio, 0)} of the energy`;
    rows.push({ out, speed: ratio, energy: ratio, verdict, works: out === k });
  }
  return rows;
}

// What one impact did, as fractions of the fastest incoming ball.
export function summarize(episode, masses) {
  const before = [...episode.before];
  const after = [...episode.after];
  const v0 = Math.max(...before.map(Math.abs));
  const ke = (v, i) => 0.5 * masses[i] * v * v;
  const total = before.reduce((s, v, i) => s + ke(v, i), 0);
  const shares = after.map((v, i) => ke(v, i) / total);
  const ratios = after.map((v) => v / v0);
  const struck = before.map((v) => Math.abs(v) > 0.5 * v0);
  const leaving = ratios.map((r, i) => Math.abs(r) > 0.5 && !struck[i]);
  return {
    speed: v0,
    before: before.map((v) => v / v0),
    ratios,
    shares,
    kept: shares.reduce((s, x) => s + x, 0),
    strikers: struck.filter(Boolean).length,
    leavers: leaving.filter(Boolean).length,
    duration: episode.end - episode.start,
  };
}

// The largest share of energy one ball other than the leavers carries away.
function strayShare(s) {
  let stray = 0;
  s.ratios.forEach((r, i) => {
    if (Math.abs(r) <= 0.5) stray += s.shares[i];
  });
  return stray;
}

export function story(s, mode) {
  const came = `${plural(s.strikers, 'ball')} came in at ${speed(s.speed)}`;
  if (mode === 'ideal') {
    if (s.leavers === s.strikers && strayShare(s) < 1e-4 && Math.abs(s.kept - 1) < 1e-3) {
      return `${came} and exactly ${s.strikers} left at the same speed; every ball between stayed put. `
        + 'Each bounce passes the whole speed on to the next ball, so it arrives at the far end intact.';
    }
    return `${came}; ${plural(s.leavers, 'ball')} left and ${percent(s.kept)} of the energy is still moving. `
      + 'Bounces that are not perfectly elastic leave some speed behind at every step.';
  }
  const fastest = Math.max(...s.ratios.map(Math.abs));
  const stray = strayShare(s);
  return `${came}. The impact took ${micro(s.duration)}; the fastest ball left at `
    + `${percent(fastest)} of that speed, and the balls that were meant to stay still kept `
    + `${percent(stray)} of the energy. `
    + (s.kept < 0.999 ? `${percent(1 - s.kept)} was lost to the squeeze. ` : '')
    + 'Real balls are springs, so the push spreads a little as it travels.';
}

export const MODE_NOTE = {
  hertz: 'Steel balls squeeze each other by about a hundredth of a millimetre; the force grows as the squeeze to the power 3/2.',
  ideal: 'Each touching pair bounces instantly, one pair after another, the way the cradle is usually explained.',
};
