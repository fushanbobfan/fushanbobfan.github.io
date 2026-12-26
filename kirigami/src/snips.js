// Ready-made snips and finished designs, as lines for cut.js to follow.

import { R, wedgeAngle } from './sheet.js';
import { nearestOn } from './cut.js';

const arc = Array.from({ length: 17 }, (_, i) => {
  const turn = (Math.PI * i) / 16;
  return [-Math.cos(turn), Math.sin(turn)];
});
// Half of the usual heart curve, from its point to the dip between the lobes.
const heart = Array.from({ length: 21 }, (_, i) => {
  const t = Math.PI * (1 - i / 20);
  const up = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [(up + 5) / 12, Math.sin(t) ** 3 * 1.25];
});

// Each outline starts and ends on the edge being cut: [distance along it, depth].
export const SHAPES = {
  point: { name: 'a point', line: [[-1, 0], [0, 1], [1, 0]] },
  round: { name: 'a half circle', line: arc },
  square: { name: 'a square notch', line: [[-1, 0], [-1, 1], [1, 1], [1, 0]] },
  petal: { name: 'half a petal', line: [[-1, 0], [-0.6, 0.35], [-0.1, 0.55], [0.4, 0.55], [0.8, 0.36], [1.1, 0]] },
  heart: { name: 'half a heart', line: heart },
  tree: {
    name: 'half a fir tree',
    line: [[-1, 0], [-1, 0.16], [-0.72, 0.16], [-0.72, 0.85], [-0.12, 0.32], [-0.2, 0.66], [0.38, 0.22], [0.3, 0.46], [1.1, 0]],
  },
};

export const SPOTS = {
  A: 'right fold',
  B: 'left fold',
  rim: 'rim',
  tip: 'tip, right across',
};

const polar = (r, turn) => ({ x: r * Math.cos(turn), y: r * Math.sin(turn) });

// `at` runs from 0 to 1: from the tip to the rim on a fold or for the tip, and from
// the right fold to the left one on the rim. `size` is in thousandths of the radius.
export function snip({ spot, shape, at, size }, arms) {
  const angle = wedgeAngle(arms);
  const { line } = SHAPES[shape];
  const over = 6;
  if (spot === 'tip') {
    // Fit the whole outline between the folds, or it would cross one of them twice.
    const ends = Math.max(-line[0][0], line.at(-1)[0]);
    const widest = Math.max(...line.map(([along]) => Math.abs(along)));
    const reach = widest > ends ? widest * 1.1 : ends;
    const across = line.map(([along, depth]) => polar(at * R + depth * size, (angle * (along / reach + 1)) / 2));
    return [polar(at * R, -0.2), ...across, polar(at * R, angle + 0.2)];
  }
  // Start and finish a little way off the paper.
  const [first, last] = [line[0], line.at(-1)];
  const full = [[first[0], -over / size], ...line, [last[0], -over / size]];
  if (spot === 'rim') {
    const turn = at * angle;
    return full.map(([along, depth]) => {
      const r = R + over - depth * size;
      return {
        x: r * Math.cos(turn) - along * size * Math.sin(turn),
        y: r * Math.sin(turn) + along * size * Math.cos(turn),
      };
    });
  }
  return full.map(([along, depth]) => {
    const [x, y] = [at * R + along * size, depth * size];
    if (spot === 'A') return { x, y };
    // The left fold is the right one seen in a mirror down the middle of the wedge.
    return { x: x * Math.cos(angle) + y * Math.sin(angle), y: x * Math.sin(angle) - y * Math.cos(angle) };
  });
}

// A line through [radius, share of the wedge angle] pairs.
const through = (...points) => (arms) => points.map(([r, share]) => polar(r * R, share * wedgeAngle(arms)));
// With more arms the wedge is narrower, so the snips shrink to fit.
const ready = (spot, shape, at, size) => (arms) => snip({ spot, shape, at, size: size * Math.min(1, 6 / arms) }, arms);

export const DESIGNS = {
  star: {
    name: 'Snow star',
    cuts: [
      through([1.02, 1.1], [0.62, 1.05], [0.66, 0.72], [0.8, 0.7], [0.74, 0.52], [0.9, 0.42], [0.86, 0.24], [1.03, 0.14]),
      ready('A', 'point', 0.8, 95),
      ready('A', 'petal', 0.52, 130),
      ready('B', 'point', 0.5, 80),
      ready('B', 'petal', 0.27, 75),
      ready('tip', 'point', 0.09, 60),
    ],
  },
  hearts: {
    name: 'Hearts',
    cuts: [
      through([1.03, -0.1], [0.96, 0.02], [0.99, 0.2], [0.98, 0.35], [0.93, 0.5], [0.98, 0.65], [0.99, 0.8], [0.96, 0.98], [1.03, 1.1]),
      ready('A', 'heart', 0.66, 150),
      ready('B', 'heart', 0.42, 95),
      ready('B', 'round', 0.8, 75),
      ready('tip', 'round', 0.1, 70),
    ],
  },
  forest: {
    name: 'Ring of firs',
    cuts: [
      ready('A', 'tree', 0.68, 210),
      ready('B', 'tree', 0.62, 160),
      ready('A', 'round', 0.3, 50),
      ready('rim', 'round', 0.5, 45),
      ready('tip', 'point', 0.08, 80),
    ],
  },
  lace: {
    name: 'Lace',
    cuts: [
      through([1.02, -0.1], [0.95, 0], [0.99, 0.12], [0.99, 0.25], [0.93, 0.36], [0.99, 0.48], [0.99, 0.6], [0.93, 0.72], [0.99, 0.84], [0.99, 0.95], [1.02, 1.1]),
      ready('A', 'round', 0.82, 62),
      ready('B', 'round', 0.8, 62),
      ready('A', 'point', 0.6, 100),
      ready('B', 'point', 0.6, 100),
      ready('A', 'round', 0.4, 55),
      ready('B', 'round', 0.4, 55),
      ready('A', 'petal', 0.22, 42),
      ready('tip', 'round', 0.08, 25),
    ],
  },
  apart: {
    name: 'One that falls apart',
    cuts: [
      ready('A', 'heart', 0.7, 140),
      ready('B', 'point', 0.75, 110),
      through([0.06, 1.4], [0.09, 0.8], [0.25, 0.38], [0.45, 0.24], [0.6, 0.45], [0.9, 0.35], [1.03, 0.2]),
    ],
  },
};

// The same cut on a packet folded for another number of arms. Angles are measured
// from the middle of the wedge, so that what lies between the folds stays between
// them and what lies outside stays on its own side.
export function refold(path, from, to) {
  const [old, half] = [wedgeAngle(from) / 2, wedgeAngle(to) / 2];
  return path.map(({ x, y }) => {
    let turn = Math.atan2(y, x) - old;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    const wide = Math.abs(turn);
    const now = wide <= old ? (wide * half) / old : half + ((wide - old) * (Math.PI - half)) / (Math.PI - old);
    return polar(Math.hypot(x, y), half + Math.sign(turn) * now);
  });
}

// The shape of a hand-drawn line in fewer points, on whole numbers.
export function simplify(path, slack = 1.5) {
  const kept = (from, to) => {
    let far = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const { distance } = nearestOn(path[from], path[to], path[i].x, path[i].y);
      if (distance > far) [far, at] = [distance, i];
    }
    return far > slack ? [...kept(from, at), ...kept(at, to)] : [path[from]];
  };
  const thin = path.length > 1 ? [...kept(0, path.length - 1), path.at(-1)] : path;
  return thin.map(({ x, y }) => ({ x: Math.round(x), y: Math.round(y) }))
    .filter((p, i, all) => !i || p.x !== all[i - 1].x || p.y !== all[i - 1].y);
}
