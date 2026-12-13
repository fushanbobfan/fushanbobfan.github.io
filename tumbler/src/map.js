// How many ways a shape can rest, for every place its centre of mass could be.
//
// The toy rests where the contact normal passes through its centre of mass
// G, so the number of resting and balance positions is the number of normals
// to the outline that pass through G. That number changes only where G
// crosses the evolute, the curve traced by the outline's centres of
// curvature
//   e(phi) = c(phi) - (p + p'') n = p' t - p'' n,
// and it changes by two for each branch crossed: one rest and one balance
// point appear or vanish together.

const TAU = 2 * Math.PI;

export function evolute(shape, count = 1440) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const phi = (i / count) * TAU;
    const dp = shape.dp(phi);
    const ddp = shape.ddp(phi);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    pts.push({ x: -dp * s - ddp * c, y: dp * c - ddp * s });
  }
  return pts;
}

// Number of stable rests with the centre of mass at q, from the sign changes
// of h'(phi) = p'(phi) + q.x sin(phi) - q.y cos(phi) round the turn. A
// change from negative to positive is a bottom of h: a stable rest.
export function stableCount(shape, q, samples = 720) {
  // Sample between whole fractions of the turn, so that the zeros a
  // symmetric shape has at 0, 90 and 180 degrees never fall on a sample.
  const f = (i) => {
    const phi = ((i + 0.5) / samples) * TAU;
    return shape.dp(phi) + q.x * Math.sin(phi) - q.y * Math.cos(phi);
  };
  let count = 0;
  let prev = f(samples - 1);
  for (let i = 0; i < samples; i++) {
    const cur = f(i);
    if (prev < 0 && cur >= 0) count++;
    prev = cur;
  }
  return count;
}

// The count on a grid of cells covering the box, for painting the shape.
// Cells whose centre lies outside the outline get -1.
export function restMap(shape, box, cols, rows, inside, samples = 360) {
  const out = new Int8Array(cols * rows);
  const tableP = new Float64Array(samples);
  const sin = new Float64Array(samples);
  const cos = new Float64Array(samples);
  for (let i = 0; i < samples; i++) {
    const phi = ((i + 0.5) / samples) * TAU;
    tableP[i] = shape.dp(phi);
    sin[i] = Math.sin(phi);
    cos[i] = Math.cos(phi);
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const q = {
        x: box.x0 + ((c + 0.5) / cols) * (box.x1 - box.x0),
        y: box.y1 - ((r + 0.5) / rows) * (box.y1 - box.y0),
      };
      if (!inside(q)) {
        out[r * cols + c] = -1;
        continue;
      }
      let count = 0;
      let prev = tableP[samples - 1] + q.x * sin[samples - 1] - q.y * cos[samples - 1];
      for (let i = 0; i < samples; i++) {
        const cur = tableP[i] + q.x * sin[i] - q.y * cos[i];
        if (prev < 0 && cur >= 0) count++;
        prev = cur;
      }
      out[r * cols + c] = count;
    }
  }
  return out;
}
