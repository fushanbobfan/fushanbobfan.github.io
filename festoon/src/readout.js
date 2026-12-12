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
