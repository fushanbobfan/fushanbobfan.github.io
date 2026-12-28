// The sentences under the picture.
import { bestReach } from './stack.js';

const lengths = (reach) => `${reach.toFixed(2)} brick length${reach.toFixed(2) === '1.00' ? '' : 's'}`;
const top = (count) => (count === 1 ? 'the top brick' : `the top ${count} bricks`);
const capital = (text) => text[0].toUpperCase() + text.slice(1);

export function reachText(bricks, reach) {
  const who = bricks === 1 ? 'One brick' : `${bricks} bricks`;
  const verb = bricks === 1 ? 'reaches' : 'reach';
  if (reach <= 0.005) return `${who}, and nothing past the edge yet.`;
  const best = bestReach(bricks);
  const left = best - reach;
  const rest = left < 0.0005
    ? `No stack of ${bricks === 1 ? 'one' : bricks} with one brick to a row gets further.`
    : `The best with one to a row is ${best.toFixed(2)}.`;
  return `${who} ${verb} ${lengths(reach)} past the edge. ${rest}`;
}

const under = (k, bricks) => (k === bricks - 1 ? 'the table' : 'the brick below');

// About the seam under brick k from the top.
export function seamText(k, bricks, spare) {
  const [who, verb] = [capital(top(k + 1)), k ? 'balance' : 'balances'];
  if (spare < 0.0005) return `${who} ${verb} exactly over the edge of ${under(k, bricks)}, with nothing to spare.`;
  return `${who} ${verb} on ${under(k, bricks)}, ${(spare * 100).toFixed(1)}% of a brick length from tipping.`;
}

export const fallText = (k, bricks, all) => (all && bricks > 1
  ? 'At every seam the weight above was past an edge, and the stack came apart.'
  : `The weight of ${top(k + 1)} was past the edge of ${under(k, bricks)}, so ${k ? 'they' : 'it'} tipped over.`);

export const topText = (xs) => (xs[0] - 0.5 > 1e-9 ? 'No part of the top brick is above the table any more.' : '');
