// What is on the page, written into its address and read back.
import { WHEELS } from './wheel.js';
import { ROADS } from './shapes.js';
import { LONGEST, SHORTEST, SPOKES } from './own.js';

export const BUMPS = [1, 2, 3, 4, 5, 6, 8];
export const LAPS = [1, 2, 3];
export const STEEP = { least: 2, most: 40 };

// `made` is one of { wheel }, { shape, bumps, steep } and { spokes }.
export function toHash({ made, flat, laps }) {
  const parts = [];
  if (made.wheel) parts.push(`wheel=${made.wheel}`);
  else if (made.shape) parts.push(`road=${made.shape}`, `bumps=${made.bumps}`, `height=${made.steep}`);
  else parts.push(`spokes=${made.spokes.map((r) => Math.round(r * 100)).join('.')}`);
  if (flat) parts.push('ground=flat');
  if (laps !== 1) parts.push(`turns=${laps}`);
  return `#${parts.join('&')}`;
}

const known = (table, key) => key !== null && Object.hasOwn(table, key);
const whole = (text) => (/^\d{1,3}$/.test(text ?? '') ? Number(text) : NaN);

function readMade(given) {
  if (known(WHEELS, given.get('wheel'))) return { wheel: given.get('wheel') };
  if (known(ROADS, given.get('road'))) {
    const [bumps, steep] = [whole(given.get('bumps')), whole(given.get('height'))];
    if (BUMPS.includes(bumps) && steep >= STEEP.least && steep <= STEEP.most) return { shape: given.get('road'), bumps, steep };
  }
  const spokes = (given.get('spokes') ?? '').split('.').map((text) => whole(text) / 100);
  if (spokes.length === SPOKES && spokes.every((r) => r >= SHORTEST && r <= LONGEST)) return { spokes };
  return null;
}

// Null for an address that names no wheel.
export function fromHash(hash) {
  const given = new URLSearchParams(hash.replace(/^#/, ''));
  const made = readMade(given);
  if (!made) return null;
  const laps = whole(given.get('turns'));
  return { made, flat: given.get('ground') === 'flat', laps: LAPS.includes(laps) ? laps : 1 };
}
