// Puts what the bike does at a given speed into words, from its eigenvalues.

import { G, SEARCH_TOP, eigenvalues, stableRange, steerPerLean } from './bike.js';

export function duration(seconds) {
  if (!Number.isFinite(seconds) || seconds > 100) return 'more than 100 s';
  if (seconds < 1) return `${seconds.toFixed(2)} s`;
  if (seconds < 10) return `${seconds.toFixed(1)} s`;
  return `${Math.round(seconds)} s`;
}

export function speedText(v) {
  return `${v.toFixed(1)} m/s (${(v * 3.6).toFixed(1)} km/h)`;
}

// The mode that decides the bike's fate: the eigenvalue with the largest
// real part. With the handlebars locked only the lean is left, and it falls
// at the rate sqrt(-g K0[0][0] / M[0][0]) whatever the speed.
export function dominant(bike, v, locked = false) {
  if (locked) return { re: Math.sqrt((-G * bike.K0[0][0]) / bike.M[0][0]), im: 0 };
  return eigenvalues(bike, v).reduce((a, b) => (b.re > a.re ? b : a));
}

// The stable speeds in words: "between 4.3 and 6.0 m/s", "above 4.3 m/s",
// or null when there are none.
// A narrow band gets two decimals so its ends do not round together.
export function bandText(range) {
  if (!range) return null;
  if (range.capsize === null) return `from ${range.weave.toFixed(1)} m/s to beyond ${SEARCH_TOP} m/s`;
  const digits = range.capsize - range.weave < 0.2 ? 2 : 1;
  return `between ${range.weave.toFixed(digits)} and ${range.capsize.toFixed(digits)} m/s`;
}

export function verdict(bike, v, locked = false) {
  const mode = dominant(bike, v, locked);
  const range = stableRange(bike);
  if (locked) return 'locked';
  if (mode.re < 0) return 'stable';
  if (range && range.capsize !== null && v > range.capsize) return 'capsize';
  // A wobble counts as a weave only if the bike lives through a few swings:
  // one that more than doubles two and a half times per swing (about six
  // times bigger each swing) falls before it is seen to swing.
  if (mode.im === 0) return 'fall';
  const swingsPerDoubling = (Math.LN2 / mode.re) / ((2 * Math.PI) / Math.abs(mode.im));
  return swingsPerDoubling >= 0.4 ? 'weave' : 'fall';
}

export function story(bike, v, locked = false) {
  const mode = dominant(bike, v, locked);
  const range = stableRange(bike);
  const band = bandText(range);
  const settles = band ? `Only ${band} does it settle.` : 'This bike settles at no speed.';
  const doubling = duration(Math.LN2 / mode.re);
  switch (verdict(bike, v, locked)) {
    case 'locked':
      return `With the handlebars locked the bike cannot steer its wheels back under itself, so it falls like a stick standing on end: the lean doubles every ${doubling}, at any speed.`;
    case 'stable':
      return `At ${speedText(v)} the bike rights itself. As it starts to lean, its front wheel turns the same way and steers the wheels back under it. A push dies away, halving every ${duration(-Math.LN2 / mode.re)}.`;
    case 'capsize':
      return `At ${speedText(v)} the bike falls over, but slowly. ${Math.abs(steerPerLean(bike, v, mode.re)) < 0.5 ? 'The front wheel turns only a little at this speed, so the lean' : 'The lean'} creeps up without a wobble, doubling every ${doubling}${Math.LN2 / mode.re > 3 ? ': slow enough for a rider to correct without noticing' : ''}.`;
    case 'weave':
      return `At ${speedText(v)} the bike weaves. It steers into each lean but overshoots, so it swings from side to side, once every ${duration((2 * Math.PI) / Math.abs(mode.im))}, and each swing is bigger than the last: the wobble doubles every ${doubling}. ${settles}`;
    default:
      if (range && v < range.weave) {
        return `At ${speedText(v)} the bike falls over. It is too slow to steer under itself, and the lean doubles every ${doubling}.`;
      }
      return `At ${speedText(v)} the bike falls over: its steering does not catch the lean, which doubles every ${doubling}. ${settles}`;
  }
}
