// Light through a gap in the leaves, landing on flat ground.
//
// Every point of the gap lets through a narrow cone of rays from the whole
// disc of the Sun, so every point paints a small picture of the Sun on the
// ground. The spot is the gap's shape smeared by that picture: the
// convolution of the gap with the Sun's image. Close to the ground the
// Sun's image is tiny and the spot keeps the gap's shape; far from it the
// Sun's image is much larger than the gap and the spot becomes the Sun.
//
// Ground coordinates are metres, x to the right and y towards the Sun, seen
// from above. The gap is a horizontal patch of canopy at height h, centred
// over the origin; the sideways shift of the whole spot (h / tan e) is left
// out because it moves the spot without changing it.

export const SUN_RADIUS = (0.533 / 2) * Math.PI / 180;
export const MOON_TO_SUN = 1;

const DEG = Math.PI / 180;

// Semi-axes of the Sun's image cast by a single point at height h with the
// Sun at elevation e: across the sun's direction h α / sin e, along it
// h α / sin² e.
export function sunImage(height, elevationDeg) {
  const s = Math.sin(elevationDeg * DEG);
  return { across: (height * SUN_RADIUS) / s, along: (height * SUN_RADIUS) / (s * s) };
}

// Where the Moon's centre sits on the Sun's disc, in Sun radii, for an
// eclipse that covers `magnitude` of the Sun's diameter. The angle is
// measured on the sky from straight up, turning to the right.
export function moonOffset(magnitude, angleDeg = 45) {
  if (!(magnitude > 0)) return null;
  const d = 1 + MOON_TO_SUN - 2 * magnitude;
  return { x: d * Math.sin(angleDeg * DEG), y: d * Math.cos(angleDeg * DEG) };
}

// Share of the Sun's disc left uncovered by the Moon.
export function visibleShare(magnitude, angleDeg = 45) {
  const m = moonOffset(magnitude, angleDeg);
  if (!m) return 1;
  const d = Math.hypot(m.x, m.y);
  const r = MOON_TO_SUN;
  if (d >= 1 + r) return 1;
  if (d <= r - 1) return 0;
  if (d <= 1 - r) return 1 - r * r;
  const a = Math.acos((d * d + 1 - r * r) / (2 * d));
  const b = Math.acos((d * d + r * r - 1) / (2 * d * r));
  const overlap = a + r * r * b - 0.5 * Math.sqrt((-d + 1 + r) * (d + 1 - r) * (d - 1 + r) * (d + 1 + r));
  return 1 - overlap / Math.PI;
}

// Open cells of an n × n gap mask (row 0 at the far side, towards the Sun).
export function gapCells(mask, n) {
  const cells = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (mask[j * n + i]) cells.push([i, j]);
  return cells;
}

// Width and length of the open part of the mask, in metres, for a mask box
// `width` metres across.
export function gapExtent(mask, n, width) {
  let i0 = n, i1 = -1, j0 = n, j1 = -1;
  for (const [i, j] of gapCells(mask, n)) {
    i0 = Math.min(i0, i); i1 = Math.max(i1, i);
    j0 = Math.min(j0, j); j1 = Math.max(j1, j);
  }
  if (i1 < 0) return { width: 0, length: 0, area: 0 };
  const c = width / n;
  return { width: (i1 - i0 + 1) * c, length: (j1 - j0 + 1) * c, area: gapCells(mask, n).length * c * c };
}

// Half-width of a square ground view that holds the whole spot with a margin.
export function viewHalfWidth(gapWidth, image) {
  return 0.62 * Math.max(gapWidth + 2 * image.across, gapWidth + 2 * image.along);
}

// Coverage of each ground pixel by the gap: an m × m grid of fractions over
// the square [-half, half]², row 0 at the far side.
export function rasterGap(mask, n, gapWidth, m, half) {
  const out = new Float64Array(m * m);
  const p = (2 * half) / m;
  const c = gapWidth / n;
  for (const [i, j] of gapCells(mask, n)) {
    const x0 = -gapWidth / 2 + i * c, x1 = x0 + c;
    const y1 = gapWidth / 2 - j * c, y0 = y1 - c;
    const pi0 = Math.max(0, Math.floor((x0 + half) / p)), pi1 = Math.min(m - 1, Math.floor((x1 + half) / p));
    const pj0 = Math.max(0, Math.floor((half - y1) / p)), pj1 = Math.min(m - 1, Math.floor((half - y0) / p));
    for (let pj = pj0; pj <= pj1; pj++) {
      const top = half - pj * p, bottom = top - p;
      const oy = Math.min(top, y1) - Math.max(bottom, y0);
      if (oy <= 0) continue;
      for (let pi = pi0; pi <= pi1; pi++) {
        const left = -half + pi * p, right = left + p;
        const ox = Math.min(right, x1) - Math.max(left, x0);
        if (ox > 0) out[pj * m + pi] += (ox * oy) / (p * p);
      }
    }
  }
  return out;
}

// The rows of the Sun's image as a list of { y, weight, spans }, each span a
// [left, right] stretch in x that receives sunlight. A partial eclipse cuts
// a Moon-shaped bite out of each row.
export function kernelRows(image, rows, eclipse = null) {
  const out = [];
  const dy = (2 * image.along) / rows;
  let full = 0;
  for (let r = 0; r < rows; r++) {
    const ky = -image.along + (r + 0.5) * dy;
    const t = ky / image.along;
    const a = image.across * Math.sqrt(Math.max(0, 1 - t * t));
    full += 2 * a * dy;
    let spans = [[-a, a]];
    if (eclipse) {
      // The Sun's top lands towards the Sun (+y) and its right-hand side on
      // the left (-x): the ground sees the sky mirrored left to right.
      const cx = -eclipse.x * image.across, cy = eclipse.y * image.along;
      const u = (ky - cy) / (MOON_TO_SUN * image.along);
      if (Math.abs(u) < 1) {
        const b = MOON_TO_SUN * image.across * Math.sqrt(1 - u * u);
        spans = cutSpan(-a, a, cx - b, cx + b);
      }
    }
    out.push({ y: ky, weight: dy, spans });
  }
  return { rows: out, full };
}

function cutSpan(l, r, ml, mr) {
  const spans = [];
  if (ml > l) spans.push([l, Math.min(r, ml)]);
  if (mr < r) spans.push([Math.max(l, mr), r]);
  return spans.filter(([a, b]) => b > a);
}

// Sunlight on the ground under the gap, as a share of the sunlight on open
// ground, on an m × m grid over [-half, half]². A point gets the share of
// the Sun's disc it can see through the gap.
// With `wrap`, the view is one tile of an endless repeat of the gap mask:
// light that leaves one side comes in from the other, as under a canopy
// that goes on in every direction.
export function spot({ mask, n, gapWidth, height, elevation, eclipse = 0, moonAngle = 45, m = 160, half, wrap = false }) {
  const image = sunImage(height, elevation);
  const h = half ?? viewHalfWidth(gapWidth, image);
  const p = (2 * h) / m;
  let gap = rasterGap(mask, n, gapWidth, m, h);
  // A thin crescent needs more rows than a whole disc to keep its shape.
  const least = eclipse > 0 ? 48 : 8;
  const rowsCount = Math.max(least, Math.min(m, Math.ceil((2 * image.along) / p)));
  const kernel = kernelRows(image, rowsCount, moonOffset(eclipse, moonAngle));
  // Rows sampled at their midpoints misjudge how much of the Sun a thin
  // crescent leaves; scale the rows so the visible share is the exact one.
  const sampledLit = kernel.rows.reduce((s, r) => s + r.weight * r.spans.reduce((t, [a, b]) => t + b - a, 0), 0);
  const exact = visibleShare(eclipse, moonAngle) * kernel.full;
  const norm = sampledLit > 0 ? (exact / sampledLit) / kernel.full : 0;

  // When the Sun's picture is taller than the view (only on a repeating
  // view), its rows lie further apart than the pixels. Each row then stands
  // for a strip of the picture, so it sees the gap averaged over that strip.
  const strip = (2 * image.along) / rowsCount / p;
  if (strip > 1) gap = smoothRows(gap, m, strip, wrap);

  // Running sums along each row of the gap raster, so that the light from a
  // stretch of the Sun's image is a difference of two lookups.
  const sums = new Float64Array(m * (m + 1));
  for (let j = 0; j < m; j++) {
    let s = 0;
    sums[j * (m + 1)] = 0;
    for (let i = 0; i < m; i++) {
      s += gap[j * m + i];
      sums[j * (m + 1) + i + 1] = s;
    }
  }
  const cumulative = (row, t) => {
    const base = row * (m + 1);
    let laps = 0;
    if (wrap) {
      laps = Math.floor(t / m);
      t -= laps * m;
    } else {
      if (t <= 0) return 0;
      if (t >= m) return sums[base + m];
    }
    const k = Math.min(m - 1, Math.floor(t));
    return laps * sums[base + m] + sums[base + k] + (t - k) * gap[row * m + k];
  };

  const light = new Float64Array(m * m);
  if (!gap.some((v) => v > 0)) return { light, m, half: h, pixel: p, image };
  for (const { y: ky, weight, spans } of kernel.rows) {
    if (!spans.length) continue;
    const shift = ky / p;
    for (let j = 0; j < m; j++) {
      // Ground row j sees the gap at y - ky, which falls between two gap
      // rows; blend them so that rows of the Sun's image spaced unlike the
      // pixels do not leave stripes.
      const at = j + shift;
      const r0 = Math.floor(at);
      const f = at - r0;
      for (const [r, share] of [[r0, 1 - f], [r0 + 1, f]]) {
        const row = wrap ? ((r % m) + m) % m : r;
        if (row < 0 || row >= m || share <= 0) continue;
        for (let i = 0; i < m; i++) {
          const t = i + 0.5;
          let s = 0;
          for (const [l, r] of spans) s += cumulative(row, t - l / p) - cumulative(row, t - r / p);
          light[j * m + i] += s * p * weight * share;
        }
      }
    }
  }
  for (let k = 0; k < light.length; k++) light[k] *= norm;
  return { light, m, half: h, pixel: p, image };
}

// The gap raster averaged down each column over a window `width` pixels
// tall, centred on each row.
export function smoothRows(gap, m, width, wrap) {
  const out = new Float64Array(m * m);
  const column = new Float64Array(m + 1);
  const cumulative = (t) => {
    let laps = 0;
    if (wrap) {
      laps = Math.floor(t / m);
      t -= laps * m;
    } else {
      if (t <= 0) return 0;
      if (t >= m) return column[m];
    }
    const k = Math.min(m - 1, Math.floor(t));
    return laps * column[m] + column[k] + (t - k) * (column[k + 1] - column[k]);
  };
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) column[j + 1] = column[j] + gap[j * m + i];
    for (let j = 0; j < m; j++) {
      const c = j + 0.5;
      out[j * m + i] = (cumulative(c + width / 2) - cumulative(c - width / 2)) / width;
    }
  }
  return out;
}

// Summary of a spot: the brightest share, the total light (in m², which
// equals the open gap area times the visible share of the Sun), and the size
// of the part lit to at least half the brightest share.
export function measure(result) {
  const { light, m, pixel } = result;
  let peak = 0, total = 0;
  for (const v of light) {
    peak = Math.max(peak, v);
    total += v;
  }
  total *= pixel * pixel;
  let i0 = m, i1 = -1, j0 = m, j1 = -1, lit = 0;
  if (peak > 0) {
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      if (light[j * m + i] >= 0.5 * peak) {
        lit++;
        i0 = Math.min(i0, i); i1 = Math.max(i1, i);
        j0 = Math.min(j0, j); j1 = Math.max(j1, j);
      }
    }
  }
  return {
    peak,
    total,
    width: i1 < 0 ? 0 : (i1 - i0 + 1) * pixel,
    length: j1 < 0 ? 0 : (j1 - j0 + 1) * pixel,
    litArea: lit * pixel * pixel,
  };
}

// How the spot compares with the gap: the Sun's image across, divided by
// the gap's larger side. Below about a quarter the spot is the gap; above
// about four it is the Sun.
export function sunToGap(height, elevation, gap) {
  const side = Math.max(gap.width, gap.length);
  return side > 0 ? (2 * sunImage(height, elevation).across) / side : Infinity;
}

// The height at which the Sun's image across is `ratio` times the gap.
export function heightForRatio(ratio, elevation, gap) {
  const side = Math.max(gap.width, gap.length);
  return (ratio * side * Math.sin(elevation * DEG)) / (2 * SUN_RADIUS);
}
