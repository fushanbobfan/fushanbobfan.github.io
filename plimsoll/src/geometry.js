// Plane polygons as arrays of [x, y] points, listed once round the outline
// (either direction, no repeated first point).

// Signed area by the shoelace formula: positive when the points run
// anticlockwise with y up.
export function signedArea(poly) {
  let s = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % n];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

export function area(poly) {
  return Math.abs(signedArea(poly));
}

// Centroid of the region the polygon encloses. A polygon with no area has
// no centroid; it returns null.
export function centroid(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, n = poly.length; i < n; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % n];
    const cross = x1 * y2 - x2 * y1;
    a += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }
  if (Math.abs(a) < 1e-12) return null;
  return [cx / (3 * a), cy / (3 * a)];
}

// Turn every point anticlockwise by `angle` radians about `centre`.
export function rotate(poly, angle, centre = [0, 0]) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const [ox, oy] = centre;
  return poly.map(([x, y]) => {
    const dx = x - ox;
    const dy = y - oy;
    return [ox + c * dx - s * dy, oy + s * dx + c * dy];
  });
}

// The part of the polygon at or below the horizontal line y = level. Clipping
// against one half-plane keeps a concave outline in one piece: where the
// part below falls into separate pieces (the two hulls of a catamaran), they
// are joined by edges that run along the line and enclose no area, so the
// area and centroid still come out right.
export function clipBelow(poly, level) {
  const out = [];
  for (let i = 0, n = poly.length; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    const pIn = p[1] <= level;
    const qIn = q[1] <= level;
    if (pIn) out.push(p);
    if (pIn !== qIn) {
      const t = (level - p[1]) / (q[1] - p[1]);
      out.push([p[0] + t * (q[0] - p[0]), level]);
    }
  }
  return out;
}

// Where the line y = level crosses the outline, as sorted x values. For a
// simple polygon they pair up into the stretches of the line inside it.
export function crossings(poly, level) {
  const xs = [];
  for (let i = 0, n = poly.length; i < n; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % n];
    // Half-open test, so a vertex on the line is counted once.
    if ((y1 <= level && y2 > level) || (y2 <= level && y1 > level)) {
      xs.push(x1 + ((level - y1) / (y2 - y1)) * (x2 - x1));
    }
  }
  return xs.sort((a, b) => a - b);
}

export function bounds(poly) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}
