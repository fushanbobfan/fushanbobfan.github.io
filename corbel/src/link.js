// A pile written into the page's address and read back.
import { MOST, REACH, ROWS, sound } from './pile.js';

// The best piles stand on a knife edge, so places are kept to a hundred-millionth of a brick.
const FINE = 1e8;

export const toHash = (bricks) => `#pile=${bricks.map(({ x, row }) => `${row}${Math.round((x - REACH.least) * FINE).toString(36)}`).join('.')}`;

// Null for an address that holds no proper pile.
export function fromHash(hash) {
  const text = new URLSearchParams(hash.replace(/^#/, '')).get('pile') ?? '';
  const parts = text.split('.');
  if (parts.length > MOST || !parts.every((part) => /^\d[\da-z]{1,6}$/.test(part))) return null;
  const bricks = parts.map((part) => ({ x: parseInt(part.slice(1), 36) / FINE + REACH.least, row: Number(part[0]) }));
  const inside = bricks.every(({ x, row }) => row < ROWS && x <= REACH.most + 1e-7);
  return inside && sound(bricks) ? bricks : null;
}
