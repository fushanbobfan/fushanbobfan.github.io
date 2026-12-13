// Sentences and numbers for the page.

const DEG = 180 / Math.PI;

export function formatAngle(theta) {
  const d = Math.round(theta * DEG);
  if (d === 0) return 'upright';
  if (Math.abs(d) === 180) return 'upside down';
  return `${Math.abs(d)}° ${d > 0 ? 'to the left' : 'to the right'}`;
}

export const formatCm = (m) => `${(m * 100).toFixed(1)} cm`;
export const formatShare = (f) => `${Math.round(f * 100)}%`;

function list(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const count = (n) => WORDS[n] || String(n);

export function restSentence(eq, uniform) {
  if (eq.neutral) {
    return 'Weighted at its very centre, the disc is balanced in every position: it stays wherever it is put down and never rolls.';
  }
  const stable = eq.rests.filter((r) => r.stable);
  const unstable = eq.rests.length - stable.length;
  let s;
  if (stable.length === 1) {
    const at = formatAngle(stable[0].theta);
    const top = formatAngle(eq.rests.find((r) => !r.stable).theta);
    s = `Only one way to rest: set it down any way at all and it rolls back to ${at === 'upright' ? 'stand upright' : `rest ${at}`}. The one other level spot, ${top}, is a balance point it holds only if placed perfectly. That is a roly-poly toy.`;
  } else {
    s = `${count(stable.length)[0].toUpperCase()}${count(stable.length).slice(1)} ways to rest (${list(stable.map((r) => formatAngle(r.theta)))}), with ${count(unstable)} balance points between them that it holds only if placed perfectly.`;
  }
  if (uniform) {
    s += ' An evenly weighted shape always has at least two: in the plane no uniform convex body can manage with one (Domokos, Papadopulos and Ruina, 1994). Add ballast to get down to one.';
  }
  return s;
}

// What happens if the toy is held at theta and let go gently.
export function letGoSentence(eq, theta, dir, target) {
  if (eq.neutral) return 'It stays where it is.';
  const near = eq.rests.find((r) => Math.abs(Math.atan2(Math.sin(r.theta - theta), Math.cos(r.theta - theta))) < 0.5 / (180 / Math.PI));
  if (near && near.stable) return 'Resting: nudge it and it rocks back to here.';
  if (near) return 'Balanced on a knife edge: the smallest nudge tips it one way or the other.';
  const way = dir > 0 ? 'counterclockwise' : 'clockwise';
  const where = target ? `, toward its rest ${formatAngle(target.theta) === 'upright' ? 'upright' : formatAngle(target.theta)}` : '';
  return `Held here and let go gently, it rolls ${way}${where}: its centre of mass is not above the point it stands on, so its weight turns it.`;
}

// What the rolling toy can and cannot do with the energy it has: `reach` is
// the highest its centre of mass can climb, its energy over g.
export function motionSentence(eq, reachHeight, settled, minN) {
  if (settled) return 'It has rocked itself still.';
  if (eq.neutral) return 'Weighted at its centre, it rolls on at a steady pace until rolling resistance stops it.';
  const tops = eq.rests.filter((r) => !r.stable);
  const over = tops.filter((r) => r.height < reachHeight);
  let s = `It has the energy to lift its centre of mass to ${formatCm(reachHeight)}`;
  if (over.length === 0) s += ', not high enough to get over a balance point, so it rocks to and fro about one rest.';
  else if (over.length === tops.length) s += ', higher than every balance point, so it rolls right over and over.';
  else s += `, enough to get over the balance point ${list(over.map((r) => formatAngle(r.theta)))} but not every one.`;
  if (minN < 0) s += ' At this speed the floor would have to pull it down to keep it rolling: a real toy would hop.';
  return s;
}

export function floorText(minN, maxGrip) {
  if (minN < 0) return `would leave the floor: rolling needs the floor to pull, at ${minN.toFixed(2)} × its weight`;
  return `pushes up with at least ${minN.toFixed(2)} × its weight; needs a friction coefficient of at least ${maxGrip.toFixed(2)} so it does not slide`;
}

export function mapSentence(eq) {
  if (eq.neutral) return 'With the centre of mass at the very centre of the disc, the toy rests anywhere; anywhere else in a disc it rests one way only.';
  const n = eq.rests.filter((r) => r.stable).length;
  const here = `With the centre of mass where it is now, the toy has ${count(n)} ${n === 1 ? 'way' : 'ways'} to rest.`;
  return n === 1
    ? `${here} That is the roly-poly region: wherever the toy lands, it ends up the same way up.`
    : `${here} Each branch of the purple curve the centre of mass crosses adds or removes one rest and one balance point together; the roly-poly region is the part coloured for one rest.`;
}

// Shares of the area of the shape, by number of rests: [[count, share], ...].
export function sharesText(shares) {
  const pct = (f) => (f < 0.005 ? 'under 1%' : `${Math.round(f * 100)}%`);
  return shares.map(([n, f]) => `${n === 1 ? 'one rest' : `${count(n)} rests`} ${pct(f)}`).join(' · ');
}
