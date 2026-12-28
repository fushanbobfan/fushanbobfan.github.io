// The sentences under the picture.
import { bestReach } from './stack.js';
import { bestKnown } from './search.js';
import { furthest } from './pile.js';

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

// A pile with several bricks to a row, set against the best with one.
export function pileText(count, reach, stands) {
  if (!stands) return 'Nothing can hold this up. Let go and it falls.';
  if (!count) return 'Put a brick on the table.';
  const who = count === 1 ? 'One brick' : `${count} bricks`;
  if (reach <= 0.005) return `${who}, and nothing past the edge yet.`;
  const single = bestReach(count);
  if (count === 1) return `One brick reaches ${lengths(reach)} past the edge.`;
  const versus = `In single file they could ${reach > single + 0.0005 ? 'only ' : ''}reach ${single.toFixed(2)}.`;
  return `${who} reach ${lengths(reach)} past the edge. ${versus}`;
}

// What the chosen brick has on its back, with the pushes that are shown.
export function loadText(chosen, row, pushes) {
  const load = pushes.filter(({ under }) => under === chosen).reduce((sum, { size }) => sum + size, 0);
  const amount = load < 0.005 ? 'nothing' : `the weight of ${load.toFixed(2)} brick${load.toFixed(2) === '1.00' ? '' : 's'}`;
  return `The yellow brick, in row ${row + 1}, carries ${amount}.`;
}

export function searchText({ tries, best }) {
  const [reach, known] = [furthest(best), bestKnown(best.length)];
  const rest = Number(reach.toFixed(3)) >= Number(known.toFixed(3))
    ? `That is the best known for ${best.length} bricks.`
    : `The best known for ${best.length} bricks is ${known.toFixed(3)}.`;
  return `${tries.toLocaleString('en-US')} piles tried. The furthest reaches ${reach.toFixed(3)}. ${rest}`;
}
