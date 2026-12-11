// A patch of canopy: leaves with small gaps of every shape between them.
// The light on the ground under the whole patch is the sum of the spots of
// all its gaps, which is the same convolution as for one gap, run over the
// whole patch.

import { spot } from './optics.js';

export const CANOPY_GRID = 240;

// Small deterministic random numbers, so a seed always grows the same canopy.
export function random(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Gaps as polygons with a few ragged corners, a few centimetres across in a
// patch a metre wide, scattered at random but kept off the patch's edge so
// that none is cut in two where the patch repeats.
export function makeCanopy({ seed = 7, gaps = 40, n = CANOPY_GRID, size = 0.015, margin = 0.04 } = {}) {
  const rand = random(seed);
  const mask = new Uint8Array(n * n);
  const shapes = [];
  for (let g = 0; g < gaps; g++) {
    const cx = margin + (1 - 2 * margin) * rand();
    const cy = margin + (1 - 2 * margin) * rand();
    const r = size * (0.45 + rand());
    const corners = 3 + Math.floor(rand() * 4);
    const turn = rand() * 2 * Math.PI;
    const pts = [];
    for (let k = 0; k < corners; k++) {
      const a = turn + (2 * Math.PI * (k + 0.3 * rand())) / corners;
      const rr = r * (0.55 + 0.6 * rand());
      pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
    shapes.push(pts);
  }
  for (let j = 0; j < n; j++) {
    const v = (j + 0.5) / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      if (shapes.some((pts) => inside(u, v, pts))) mask[j * n + i] = 1;
    }
  }
  return mask;
}

function inside(u, v, pts) {
  let hit = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const [ua, va] = pts[a], [ub, vb] = pts[b];
    if ((va > v) !== (vb > v) && u < ((ub - ua) * (v - va)) / (vb - va) + ua) hit = !hit;
  }
  return hit;
}

// Light on the ground under a canopy patch `width` metres across, the patch
// repeating in every direction so the floor is lit as under a whole tree.
export function floor({ mask, n = CANOPY_GRID, width, height, elevation, eclipse = 0, m = 160 }) {
  return spot({ mask, n, gapWidth: width, height, elevation, eclipse, m, half: width / 2, wrap: true });
}

// Spots on the floor: the number of separate bright patches, counting a
// pixel as lit at half the brightest light, joined to its four neighbours
// across the repeating edges.
export function countSpots(result) {
  const { light, m } = result;
  let peak = 0;
  for (const v of light) peak = Math.max(peak, v);
  if (!(peak > 0)) return 0;
  const seen = new Uint8Array(m * m);
  let count = 0;
  const stack = [];
  for (let start = 0; start < m * m; start++) {
    if (seen[start] || light[start] < 0.5 * peak) continue;
    count++;
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const k = stack.pop();
      const i = k % m, j = (k - i) / m;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const q = ((j + dj + m) % m) * m + ((i + di + m) % m);
        if (!seen[q] && light[q] >= 0.5 * peak) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
  }
  return count;
}

export function openShare(mask) {
  let open = 0;
  for (const v of mask) open += v;
  return open / mask.length;
}
