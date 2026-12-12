// A chain of equal links, each a stiff rod, with its weight carried at the
// joints. The two end joints are held by the supports. Motion follows
// position Verlet steps with the link lengths enforced after each step.

export const GRAVITY = 9.81;

// Lay the chain out as a V from A down to a point under the middle of the
// chord and back up to B, so it starts with the right length and falls into
// shape from there.
export function createChain(A, B, L, links) {
  const n = links;
  const mx = (A.x + B.x) / 2;
  const my = (A.y + B.y) / 2;
  const legs = (d) => Math.hypot(mx - A.x, my - d - A.y) + Math.hypot(B.x - mx, B.y - (my - d));
  let lo = 0;
  let hi = L;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (legs(mid) < L) lo = mid;
    else hi = mid;
  }
  const M = { x: mx, y: my - (lo + hi) / 2 };
  const first = Math.hypot(M.x - A.x, M.y - A.y);
  const x = new Float64Array(n + 1);
  const y = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const s = (L * i) / n;
    if (s <= first) {
      const t = first > 0 ? s / first : 0;
      x[i] = A.x + (M.x - A.x) * t;
      y[i] = A.y + (M.y - A.y) * t;
    } else {
      const second = L - first;
      const t = second > 0 ? (s - first) / second : 1;
      x[i] = M.x + (B.x - M.x) * t;
      y[i] = M.y + (B.y - M.y) * t;
    }
  }
  return { n, x, y, px: Float64Array.from(x), py: Float64Array.from(y), rest: L / n, length: L };
}

export function setLength(chain, L) {
  chain.length = L;
  chain.rest = L / chain.n;
}

// Advance by dt seconds in `substeps` pieces. `damping` is the share of
// velocity kept per second.
export function step(chain, A, B, dt, { substeps = 4, iterations = 40, damping = 0.2 } = {}) {
  const { n, x, y, px, py } = chain;
  const h = dt / substeps;
  const keep = Math.pow(damping, h);
  for (let s = 0; s < substeps; s++) {
    for (let i = 1; i < n; i++) {
      const vx = (x[i] - px[i]) * keep;
      const vy = (y[i] - py[i]) * keep;
      px[i] = x[i];
      py[i] = y[i];
      x[i] += vx;
      y[i] += vy - GRAVITY * h * h;
    }
    px[0] = x[0] = A.x;
    py[0] = y[0] = A.y;
    px[n] = x[n] = B.x;
    py[n] = y[n] = B.y;
    for (let k = 0; k < iterations; k++) {
      // Sweep from alternate ends so neither support is favoured.
      if (k % 2 === 0) for (let i = 0; i < n; i++) relax(chain, i);
      else for (let i = n - 1; i >= 0; i--) relax(chain, i);
    }
  }
}

function relax(chain, i) {
  const { n, x, y, rest } = chain;
  const dx = x[i + 1] - x[i];
  const dy = y[i + 1] - y[i];
  const d = Math.hypot(dx, dy) || 1e-12;
  const diff = (d - rest) / d;
  const fixedA = i === 0;
  const fixedB = i + 1 === n;
  if (fixedA && fixedB) return;
  if (fixedA) {
    x[i + 1] -= dx * diff;
    y[i + 1] -= dy * diff;
  } else if (fixedB) {
    x[i] += dx * diff;
    y[i] += dy * diff;
  } else {
    x[i] += dx * diff * 0.5;
    y[i] += dy * diff * 0.5;
    x[i + 1] -= dx * diff * 0.5;
    y[i + 1] -= dy * diff * 0.5;
  }
}

// Fastest joint speed over the last step, in metres per second.
export function fastest(chain, dt) {
  let best = 0;
  for (let i = 1; i < chain.n; i++) {
    best = Math.max(best, Math.hypot(chain.x[i] - chain.px[i], chain.y[i] - chain.py[i]));
  }
  return best / dt;
}

// Kick every joint sideways and up by a random amount, as if the chain were shaken.
export function shake(chain, strength, random = Math.random) {
  for (let i = 1; i < chain.n; i++) {
    chain.px[i] = chain.x[i] - (random() - 0.5) * strength;
    chain.py[i] = chain.y[i] - (random() - 0.2) * strength;
  }
}

// Largest vertical distance from the joints to a curve y(x), and the length
// the links actually add up to (stiff links stretch a little while settling).
export function compare(chain, curveY) {
  let worst = 0;
  let total = 0;
  for (let i = 0; i <= chain.n; i++) {
    worst = Math.max(worst, Math.abs(chain.y[i] - curveY(chain.x[i])));
    if (i > 0) total += Math.hypot(chain.x[i] - chain.x[i - 1], chain.y[i] - chain.y[i - 1]);
  }
  return { worst, total };
}

// Run until the chain is still or the step budget runs out.
export function settle(chain, A, B, { dt = 1 / 60, maxSteps = 3000, still = 1e-4, ...opts } = {}) {
  for (let k = 0; k < maxSteps; k++) {
    step(chain, A, B, dt, opts);
    if (k > 10 && fastest(chain, dt / (opts.substeps || 4)) < still) return k + 1;
  }
  return maxSteps;
}
