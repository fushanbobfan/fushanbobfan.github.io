// Gap shapes on an n × n grid. Each shape is a test on (u, v) in [-1, 1]²,
// u to the right and v towards the Sun, sampled at the cell centres.

export const GRID = 40;

function inPolygon(u, v, pts) {
  let inside = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const [ua, va] = pts[a], [ub, vb] = pts[b];
    if ((va > v) !== (vb > v) && u < ((ub - ua) * (v - va)) / (vb - va) + ua) inside = !inside;
  }
  return inside;
}

const star = Array.from({ length: 10 }, (_, k) => {
  const r = k % 2 ? 0.38 : 0.92;
  const a = (k * Math.PI) / 5;
  return [r * Math.sin(a), r * Math.cos(a) - 0.08];
});

// A ragged gap between leaves: a lobed outline with a fixed set of bumps.
function ragged(u, v) {
  const a = Math.atan2(v, u);
  const r = 0.62 + 0.18 * Math.sin(3 * a + 0.4) + 0.1 * Math.sin(5 * a + 2.1) + 0.06 * Math.cos(8 * a);
  return Math.hypot(u, v * 1.15) < r;
}

export const SHAPES = {
  triangle: { label: 'triangle', test: (u, v) => inPolygon(u, v, [[0, 0.9], [0.9, -0.75], [-0.9, -0.75]]) },
  square: { label: 'square', test: (u, v) => Math.abs(u) < 0.7 && Math.abs(v) < 0.7 },
  slit: { label: 'long slit', test: (u, v) => Math.abs(u) < 0.95 && Math.abs(v) < 0.12 },
  star: { label: 'star', test: (u, v) => inPolygon(u, v, star) },
  pair: {
    label: 'two small gaps',
    test: (u, v) => Math.hypot(u + 0.55, v - 0.3) < 0.28 || (Math.abs(u - 0.5) < 0.25 && Math.abs(v + 0.4) < 0.25),
  },
  ragged: { label: 'ragged gap', test: ragged },
};

export function makeMask(shape, n = GRID) {
  const mask = new Uint8Array(n * n);
  const { test } = SHAPES[shape];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1;
      const v = 1 - ((j + 0.5) / n) * 2;
      mask[j * n + i] = test(u, v) ? 1 : 0;
    }
  }
  return mask;
}
