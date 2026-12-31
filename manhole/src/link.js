// The shape on the page, written into its address and read back.
import { close } from './own.js';
import { TURN } from './shape.js';

const FINE = 1e6;
export const KINDS = ['3', '5', '7', '9', 'square', 'own'];

// A star closes, so its last two directions follow from the others and are left out. The first
// is kept as it is and each further one as the step from the one before.
export function toHash({ kind, round, turns }) {
  const parts = [`shape=${kind}`];
  if (kind !== 'square' && round) parts.push(`round=${round}`);
  if (kind === 'own') {
    const steps = turns.slice(0, -2).map((turn, i) => (i ? turn - turns[i - 1] : turn - TURN * Math.floor(turn / TURN)));
    parts.push(`turns=${steps.map((step) => Math.round(step * FINE).toString(36)).join('.')}`);
  }
  return `#${parts.join('&')}`;
}

// Null for an address that holds no proper shape.
export function fromHash(hash) {
  const said = new URLSearchParams(hash.replace(/^#/, ''));
  const kind = said.get('shape');
  const round = said.get('round') ?? '0';
  if (!KINDS.includes(kind) || !/^\d{1,3}$/.test(round) || Number(round) > 100) return null;
  if (kind !== 'own') return { kind, round: Number(round) };
  const steps = (said.get('turns') ?? '').split('.');
  if (![3, 5, 7].includes(steps.length) || !steps.every((step) => /^[\da-z]{1,6}$/.test(step))) return null;
  let sum = 0;
  const turns = close(steps.map((step) => (sum += parseInt(step, 36) / FINE)));
  return turns && { kind, round: Number(round), turns };
}
