// Shuffle the bricks of a pile in search of one that reaches further.
import { carry } from './balance.js';
import { REACH, ROWS, furthest, land, sound } from './pile.js';

// The furthest 1, 2, 3 ... bricks are known to reach, from the exhaustive search of Paterson
// and Zwick.
const BEST = [0.5, 0.75, 1, 1.16789, 1.30455, 1.4367, 1.53005, 1.63151, 1.71527, 1.78713,
  1.85878, 1.92509, 1.98451, 2.03822, 2.0929, 2.14384];
export const bestKnown = (count) => BEST[count - 1];

const slid = (bricks, by) => bricks.map(({ x, row }) => ({ x: x + by, row }));

// Stay this far from the brink, so that a pile written down and read back still stands.
const SAFE = 1e-6;

// Slide the whole pile out as far as it stands, or null if that is no further than `hope`.
export function slideOut(bricks, hope = 0) {
  const middle = bricks.reduce((sum, { x }) => sum + x, 0) / bricks.length;
  const lead = Math.max(...bricks.map(({ x }) => x)) + 0.5;
  const back = Math.min(...bricks.map(({ x }) => x));
  // No pile stands with its centre of mass past the edge, and most that stand at all stand
  // with it on the edge.
  let high = Math.min(-middle, REACH.most + 0.5 - lead);
  if (lead + high <= hope || back + high < REACH.least) return null;
  if (carry(slid(bricks, high)).stands) return slid(bricks, high - SAFE);
  let low = Math.max(hope - lead, REACH.least - back);
  if (low >= high || !carry(slid(bricks, low)).stands) return null;
  // The table only holds more of a pile that is further in, so halving finds the place.
  while (high - low > SAFE) {
    const half = (low + high) / 2;
    if (carry(slid(bricks, half)).stands) low = half;
    else high = half;
  }
  return slid(bricks, low);
}

const bell = (random) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const some = (list, random) => list[Math.floor(random() * list.length)];

// One change: a brick taken to another place, a nudge to a few bricks, or one brick lined up
// with another. The best piles have bricks end to end, or balanced right on the end of the one
// below, and nudges alone never hit that.
function change(bricks, random) {
  const kind = random();
  if (kind < 0.45) {
    const i = Math.floor(random() * bricks.length);
    const others = bricks.filter((_, k) => k !== i);
    const by = some(others, random);
    const spot = by && land(others, by.x + (random() * 2 - 1) * 1.2, Math.min(ROWS - 1, by.row + Math.floor(random() * 3)));
    return spot ? [...others, spot] : bricks;
  }
  if (kind < 0.6) {
    const [brick, by] = [some(bricks, random), some(bricks, random)];
    const apart = Math.abs(brick.row - by.row);
    if (brick === by || apart > 1) return bricks;
    const x = by.x + (random() < 0.5 ? -1 : 1) * (apart ? 0.5 : 1);
    return bricks.map((other) => (other === brick ? { x, row: brick.row } : other));
  }
  const size = 10 ** (-0.5 - 4 * random());
  const share = 1.5 / bricks.length;
  return bricks.map((brick) => (random() < share ? { ...brick, x: brick.x + size * bell(random) } : brick));
}

// A search that goes round and round: loose at first, when it also takes piles that reach less
// far, then stricter and stricter. The best pile of all is kept aside.
const LOOSE = 0.12;
const STRICT = 1e-5;

export function searchFrom(bricks, random = Math.random) {
  const start = slideOut(bricks);
  return start && { now: start, best: start, tries: 0, round: Math.max(6000, 500 * bricks.length), random };
}

// Enough rounds that another seldom helps.
const ROUNDS = 12;
export const spent = ({ tries, round, best }) => tries >= ROUNDS * round || furthest(best) > bestKnown(best.length) - 1e-4;

// One change, kept or not. Says whether the best got better.
export function attempt(search) {
  const { now, random, round } = search;
  const part = (search.tries % round) / round;
  search.tries += 1;
  const next = change(now, random);
  if (next === now || !sound(next)) return false;
  const slack = LOOSE * (STRICT / LOOSE) ** part;
  const found = slideOut(next, furthest(now) + slack * Math.log(1 - random()));
  if (!found) return false;
  search.now = found;
  if (furthest(found) <= furthest(search.best) + SAFE / 10) return false;
  search.best = found;
  return true;
}
