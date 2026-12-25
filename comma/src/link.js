// A tuning written into the page's address and read back.

import { TUNINGS, COMMA } from './tuning.js';
import { LAST } from './keys.js';

export const LIMITS = { min: -6, max: 12 };

export function toHash(key, narrow) {
  if (key !== 'own') return `#${key}`;
  return `#own=${narrow.filter((_, k) => k !== LAST).map((n) => String(Number(n.toFixed(4)))).join(',')}`;
}

// { key, narrow } or null for anything that is not a tuning.
export function fromHash(hash) {
  const [key, list] = hash.replace(/^#/, '').replace(/%2C/gi, ',').split('=');
  if (Object.hasOwn(TUNINGS, key)) return { key, narrow: TUNINGS[key].narrow };
  if (key !== 'own' || !list) return null;
  const gives = list.split(',').map((s) => (s.trim() ? Number(s) : NaN));
  if (gives.length !== 11 || !gives.every((n) => n >= LIMITS.min && n <= LIMITS.max)) return null;
  gives.splice(LAST, 0, COMMA - gives.reduce((a, b) => a + b));
  return { key, narrow: gives };
}
