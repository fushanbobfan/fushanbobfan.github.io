// Each ball's share of the starting energy, sampled at a steady interval of
// model time and kept for the last `span` seconds.

export function makeHistory(n, interval = 0.02, span = 30) {
  return { n, interval, span, start: 0, next: 0, times: [], shares: [] };
}

export function resetHistory(h, startEnergy) {
  h.start = startEnergy;
  h.next = 0;
  h.times.length = 0;
  h.shares.length = 0;
}

// Record a sample if one is due at model time t.
export function record(h, t, energies) {
  if (t < h.next || !(h.start > 0)) return false;
  h.times.push(t);
  h.shares.push(Float64Array.from(energies, (e) => e / h.start));
  h.next = (Math.floor(t / h.interval) + 1) * h.interval;
  // Trim by time, since frames slower than the interval give fewer samples.
  let drop = 0;
  while (drop < h.times.length && h.times[drop] < t - h.span) drop++;
  if (drop) {
    h.times.splice(0, drop);
    h.shares.splice(0, drop);
  }
  return true;
}

// The share each ball held over the last `window` seconds, on average.
export function recentShares(h, window = 2) {
  const out = new Float64Array(h.n);
  if (!h.times.length) return out;
  const from = h.times[h.times.length - 1] - window;
  let count = 0;
  for (let k = h.times.length - 1; k >= 0 && h.times[k] >= from; k--) {
    for (let i = 0; i < h.n; i++) out[i] += h.shares[k][i];
    count++;
  }
  for (let i = 0; i < h.n; i++) out[i] /= count;
  return out;
}
