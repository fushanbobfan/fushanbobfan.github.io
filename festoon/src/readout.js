// Numbers and sentences for the panel beside the chain.

import { tensions, supportAngles, largestGap, sag } from './catenary.js';

export function formatLength(m) {
  const a = Math.abs(m);
  if (a < 0.01) return `${(m * 1000).toFixed(a < 0.001 ? 2 : 1)} mm`;
  if (a < 1) return `${(m * 100).toFixed(a < 0.1 ? 1 : 0)} cm`;
  return `${m.toFixed(a < 10 ? 2 : 1)} m`;
}

export function formatTimes(x) {
  if (x >= 100) return `${x.toFixed(0)} ×`;
  if (x >= 10) return `${x.toFixed(1)} ×`;
  return `${x.toFixed(2)} ×`;
}

export function summarize(cat, par) {
  const t = tensions(cat);
  const ang = supportAngles(cat);
  const gap = largestGap(cat.y, par.y, cat.left.x, cat.right.x);
  const span = cat.right.x - cat.left.x;
  return {
    span,
    rise: cat.right.y - cat.left.y,
    sag: sag(cat),
    paraSag: sag(par),
    gap: gap.gap,
    horizontal: t.horizontal,
    left: t.left,
    right: t.right,
    angleLeft: ang.left,
    angleRight: ang.right,
    slack: cat.length / Math.hypot(span, cat.right.y - cat.left.y) - 1,
  };
}

// One or two sentences on how close the parabola comes, scaled to the span.
export function shapeSentence(s) {
  const share = s.gap / s.span;
  const gap = formatLength(s.gap);
  if (share < 0.002) {
    return `At this sag a parabola of the same length never strays more than ${gap} from the chain, `
      + `far too little to see. That is why a hanging chain was long taken for a parabola.`;
  }
  if (share < 0.02) {
    return `A parabola of the same length strays up to ${gap} from the chain: close, but not the same `
      + `curve. Joachim Jungius showed the difference; Leibniz, Huygens and Johann Bernoulli found the `
      + `true curve in 1691.`;
  }
  return `A parabola of the same length strays up to ${gap} from the chain. The chain is flatter at `
    + `the bottom and steeper at the sides, and the deeper it hangs the plainer the difference.`;
}

// Where the chain leaves a post: positive angles are below level.
export function angleText(deg) {
  const a = Math.round(Math.abs(deg));
  if (a === 0) return 'leaving the post level';
  return `leaving the post ${a}° ${deg > 0 ? 'below' : 'above'} level`;
}

// What the posts feel.
export function pullSentence(s) {
  const h = formatTimes(s.horizontal);
  if (s.horizontal >= 2) {
    return `The chain pulls each post inwards with ${h} its own weight. Pulling a chain straight `
      + `takes ever more force: halve the sag and the pull roughly doubles.`;
  }
  if (Math.min(s.angleLeft, s.angleRight) >= 60) {
    return `The chain pulls each post inwards with only ${h} its weight: it leaves both posts `
      + `steeply, so its pull on them is mostly downward.`;
  }
  return `The chain pulls each post inwards with ${h} its weight, the same horizontal pull at every `
    + `link. Along the chain the pull grows with height, so it is greatest at the posts, and at the `
    + `higher one if they differ.`;
}

export function settleSentence(worst, speed) {
  if (speed > 0.05) return `The chain is still moving; its joints are up to ${formatLength(worst)} from the catenary.`;
  return `The chain is at rest, every joint within ${formatLength(worst)} of the catenary.`;
}

// The verdict on an arch, from the margin of its most central line of
// thrust (the share of the thickness it keeps from the nearer face) and
// the thinnest ring of its shape that stands.
export function archSentence({ shape, margin, minimum, span }) {
  const need = minimum === null
    ? 'Even a ring 60% of the span thick would not stand.'
    : minimum === 0
      ? `A ring of this shape stands even at ${formatLength(1e-4 * span)}, the thinnest this page tries.`
      : `The thinnest ring of this shape that stands is ${formatLength(minimum)}, ${formatShare(minimum / span)} of the span.`;
  if (margin < 0) {
    const how = Number.isFinite(margin)
      ? `the best one still runs ${formatShare(-margin)} of the ring's thickness outside it`
      : 'every one runs far outside it';
    return `This arch falls. No line of thrust fits inside the stones: ${how}, so joints open into `
      + `hinges and the arch folds. ${need}`;
  }
  const keep = margin >= 1 / 3
    ? 'and it can keep to the middle third of the ring, the old builders\' rule that no joint even starts to open.'
    : 1 - 2 * margin > 0.995
      ? 'but only just: it needs the whole thickness of the ring, touching its faces.'
      : `and at best it keeps within the middle ${formatShare(1 - 2 * margin)} of the ring.`;
  const chain = shape === 'catenary'
    ? ' This is the hanging chain\'s own shape, so the line of thrust runs down the middle of the ring and a very thin ring stands too.'
    : '';
  return `This arch stands. A line of thrust fits inside the stones, ${keep}${chain} ${need}`;
}

export function formatShare(x) {
  const pct = x * 100;
  if (pct < 0.1) return 'under 0.1%';
  if (pct < 1) return `${pct.toFixed(1)}%`;
  return `${pct.toFixed(0)}%`;
}

// What the cable is closest to, given its gaps to the two pure curves.
export function bridgeSentence({ q, toCatenary, toParabola }) {
  if (q === 0) {
    return 'With no road the cable is just the hanging chain: a catenary, '
      + `up to ${formatLength(toParabola)} from the parabola through the same points.`;
  }
  if (q === 1) {
    return 'With all the weight in the road the cable is exactly a parabola: every metre of span '
      + 'hangs the same load from it, as a weightless string under an evenly spread load would hang.';
  }
  const closer = toParabola < toCatenary ? 'parabola' : 'catenary';
  return `With ${formatShare(q)} of the weight in the road the cable lies between the two curves: `
    + `${formatLength(toParabola)} from the parabola at most and ${formatLength(toCatenary)} from the catenary, `
    + `closer to the ${closer}.`;
}
