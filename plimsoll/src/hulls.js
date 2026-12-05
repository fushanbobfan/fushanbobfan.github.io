// Cross-sections of four hulls, each 10 m across and 6 m from keel to deck.
// Points are in metres with the keel at the origin, x across the ship and y
// up, listed anticlockwise. Each hull carries the draft and the height of its
// centre of gravity it starts with.

export const BEAM = 10;
export const DEPTH = 6;

function arc(cx, cy, r, from, to, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = from + ((to - from) * i) / steps;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

const half = BEAM / 2;
const BILGE = 2.5;

export const HULLS = {
  barge: {
    label: 'box barge',
    outline: [[-half, 0], [half, 0], [half, DEPTH], [-half, DEPTH]],
    draft: 3,
    kg: 3.5,
  },
  cargo: {
    label: 'cargo ship (round bilge)',
    outline: [
      ...arc(-half + BILGE, BILGE, BILGE, Math.PI, 1.5 * Math.PI, 12),
      ...arc(half - BILGE, BILGE, BILGE, 1.5 * Math.PI, 2 * Math.PI, 12),
      [half, DEPTH],
      [-half, DEPTH],
    ],
    draft: 3,
    kg: 3.5,
  },
  vee: {
    label: 'V-bottomed boat',
    outline: [[0, 0], [half, 2.2], [half, DEPTH], [-half, DEPTH], [-half, 2.2]],
    draft: 3,
    kg: 3.6,
  },
  catamaran: {
    label: 'catamaran',
    outline: [
      [-half, 0], [-2.5, 0], [-2.5, 4], [2.5, 4], [2.5, 0], [half, 0], [half, DEPTH], [-half, DEPTH],
    ],
    draft: 2,
    kg: 4,
  },
};

export function hullOf(key) {
  return HULLS[key] || HULLS.barge;
}
