// The momentum sphere. Seen from the body, the angular momentum L keeps its
// length, so its direction u = L/|L| stays on the unit sphere, and it keeps
// the energy, so it stays on a level curve of f(u) = Σ uₖ² / Iₖ (2E/|L|²).
// These curves, the polhodes, circle the axes of smallest and largest
// moment; the level f = 1/I₂ through the middle axis is the separatrix.

const TAU = 2 * Math.PI;

export const level = (I, u) => u[0] ** 2 / I[0] + u[1] ** 2 / I[1] + u[2] ** 2 / I[2];

export function unitMomentum(I, w) {
  const L = [I[0] * w[0], I[1] * w[1], I[2] * w[2]];
  const n = Math.hypot(...L);
  return L.map((x) => x / n);
}

// Points of the polhode at level h, one closed loop for each sign of the
// axis it circles (axis 2 for h < 1/I₂, axis 0 for h > 1/I₂). At h = 1/I₂
// the loops meet at the ends of the middle axis.
export function polhode(I, h, n = 160) {
  const around = h <= 1 / I[1] ? 2 : 0;
  const [a, b] = around === 2 ? [0, 1] : [2, 1];
  const loops = [];
  for (const sign of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const phi = (i / n) * TAU;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const den = (c * c) / I[a] + (s * s) / I[b] - 1 / I[around];
      let r2 = den === 0 ? 1 : (h - 1 / I[around]) / den;
      r2 = Math.min(1, Math.max(0, r2));
      const r = Math.sqrt(r2);
      const u = [0, 0, 0];
      u[a] = r * c;
      u[b] = r * s;
      u[around] = sign * Math.sqrt(1 - r2);
      pts.push(u);
    }
    loops.push(pts);
  }
  return { around, loops };
}

// A family of levels spread evenly in angle from each stable axis toward
// the separatrix, which comes last.
export function polhodeLevels(I, count = 5) {
  const levels = [];
  for (const k of [0, 2]) {
    for (let j = 1; j <= count; j++) {
      // Tip u from axis k toward the middle axis by a share of 90°.
      const t = (j / (count + 1)) * (Math.PI / 2);
      const u = [0, 0, 0];
      u[k] = Math.cos(t);
      u[1] = Math.sin(t);
      levels.push(level(I, u));
    }
  }
  return { levels, separatrix: 1 / I[1] };
}

// Which principal axis a direction lies nearest to, and the angle from it.
export function nearestAxis(v) {
  const n = Math.hypot(...v);
  const k = [0, 1, 2].reduce((best, i) => (Math.abs(v[i]) > Math.abs(v[best]) ? i : best), 0);
  return { axis: k, angle: Math.acos(Math.min(1, Math.abs(v[k]) / n)) };
}

// The point of the unit sphere under screen point (x, y) on the side facing
// the camera, for a view made by draw.js makeView; null off the sphere.
export function pickSphere(x, y, width, height, scale, yaw, elev) {
  const a = (x - width / 2) / scale;
  const b = (height / 2 - y) / scale;
  const t2 = 1 - a * a - b * b;
  if (t2 < 0) return null;
  const t = Math.sqrt(t2);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const ce = Math.cos(elev);
  const se = Math.sin(elev);
  const right = [cy, -sy, 0];
  const up = [sy * se, cy * se, ce];
  const toward = [-sy * ce, -cy * ce, se];
  return [0, 1, 2].map((k) => a * right[k] + b * up[k] + t * toward[k]);
}
