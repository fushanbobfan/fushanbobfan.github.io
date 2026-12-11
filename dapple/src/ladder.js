// A row of heights for the same gap, chosen by how big the Sun's picture is
// next to the gap: from an eighth of the gap, where the spot is the gap, to
// eight times, where it is the Sun.

import { heightForRatio, spot } from './optics.js';

export const RATIOS = [0.125, 0.5, 1, 2, 4, 8];

export function ladderHeights(gap, elevation, ratios = RATIOS) {
  return ratios.map((ratio) => ({ ratio, height: heightForRatio(ratio, elevation, gap) }));
}

// The spot at each rung, each on its own scale.
export function ladder({ mask, n, gapWidth, gap, elevation, eclipse = 0, m = 72 }) {
  return ladderHeights(gap, elevation).map(({ ratio, height }) => ({
    ratio,
    height,
    label: ratioLabel(ratio),
    result: spot({ mask, n, gapWidth, height, elevation, eclipse, m }),
  }));
}

// Which rung a point on the strip falls in.
export function rungAt(x, width, count = RATIOS.length) {
  if (x < 0 || x >= width) return -1;
  return Math.floor((x / width) * count);
}

export function ratioLabel(ratio) {
  if (ratio < 1) return `Sun 1/${Math.round(1 / ratio)} of the gap`;
  if (ratio === 1) return 'Sun as wide as the gap';
  return `Sun ${ratio}× the gap`;
}
