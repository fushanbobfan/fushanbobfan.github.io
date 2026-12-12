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
// velocity kept per second. After each substep the joints are projected
// back onto a chain with exact link lengths. All links are corrected
// together: linearising the length errors gives a tridiagonal system for the
// corrections, solved directly, and a few such passes bring every link to
// within `tolerance` of its length even when the chain is nearly straight.
export function step(chain, A, B, dt, { substeps = 4, passes = 8, tolerance = 1e-7, damping = 0.2 } = {}) {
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
    restore(chain, { passes, tolerance });
  }
}

// Bring every link back to its length. The direct solve linearises the
// errors, which only holds while they are small; after a big change (the
// chain shortened a lot at once, a post moved far in one go) single links
// are relaxed one at a time first, which always shrinks the errors, until
// none is out by more than LARGE. If that is still not enough, the chain is
// laid out afresh as a V between the posts, so its links always end up the
// right length. Returns true when it had to start over.
const LARGE = 0.01;

function restore(chain, { passes = 8, tolerance = 1e-7, sweeps = 300 } = {}) {
  let restarted = false;
  for (let k = 0; k < sweeps && stretch(chain) > LARGE; k++) {
    if (k % 2 === 0) for (let i = 0; i < chain.n; i++) relax(chain, i);
    else for (let i = chain.n - 1; i >= 0; i--) relax(chain, i);
  }
  if (stretch(chain) > LARGE) {
    const { n, x, y } = chain;
    const fresh = createChain({ x: x[0], y: y[0] }, { x: x[n], y: y[n] }, chain.length, n);
    for (const key of ['x', 'y', 'px', 'py']) chain[key].set(fresh[key]);
    restarted = true;
  }
  for (let k = 0; k < passes; k++) {
    if (project(chain) < tolerance) break;
  }
  return restarted;
}

// Hold the chain where it is between the posts, with no motion: used while
// the page is paused and a post or the length changes.
export function hold(chain, A, B) {
  const { n, x, y, px, py } = chain;
  x[0] = A.x;
  y[0] = A.y;
  x[n] = B.x;
  y[n] = B.y;
  restore(chain, { passes: 20 });
  px.set(x);
  py.set(y);
}

function stretch(chain) {
  const { n, x, y, rest } = chain;
  let worst = 0;
  for (let i = 0; i < n; i++) {
    worst = Math.max(worst, Math.abs(Math.hypot(x[i + 1] - x[i], y[i + 1] - y[i]) - rest));
  }
  return worst / rest;
}

function relax(chain, i) {
  const { n, x, y, rest } = chain;
  const dx = x[i + 1] - x[i];
  const dy = y[i + 1] - y[i];
  const d = Math.hypot(dx, dy) || 1e-12;
  const diff = (d - rest) / d;
  const wa = i === 0 ? 0 : 1;
  const wb = i + 1 === n ? 0 : 1;
  if (wa + wb === 0) return;
  const share = diff / (wa + wb);
  x[i] += dx * share * wa;
  y[i] += dy * share * wa;
  x[i + 1] -= dx * share * wb;
  y[i + 1] -= dy * share * wb;
}

const scratch = { size: 0 };

function buffers(n) {
  if (scratch.size < n) {
    for (const key of ['ux', 'uy', 'err', 'diag', 'off', 'cp', 'dp', 'lam']) scratch[key] = new Float64Array(n);
    scratch.size = n;
  }
  return scratch;
}

// One projection pass. Returns the largest stretch before the pass, as a
// share of a link's length.
function project(chain) {
  const { n, x, y, rest } = chain;
  const { ux, uy, err, diag, off, cp, dp, lam } = buffers(n);
  // Inverse masses: the end joints are held, every other joint weighs the same.
  const w = (j) => (j === 0 || j === n ? 0 : 1);
  let worst = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i + 1] - x[i];
    const dy = y[i + 1] - y[i];
    const d = Math.hypot(dx, dy) || 1e-12;
    ux[i] = dx / d;
    uy[i] = dy / d;
    err[i] = d - rest;
    worst = Math.max(worst, Math.abs(err[i]));
  }
  if (worst === 0) return 0;
  // Row i: (w_i + w_i+1) lam_i - w_i+1 (u_i . u_i+1) lam_i+1 - w_i (u_i-1 . u_i) lam_i-1 = err_i
  for (let i = 0; i < n; i++) {
    diag[i] = w(i) + w(i + 1);
    off[i] = i < n - 1 ? -w(i + 1) * (ux[i] * ux[i + 1] + uy[i] * uy[i + 1]) : 0;
  }
  // Thomas algorithm for the symmetric tridiagonal system.
  cp[0] = off[0] / diag[0];
  dp[0] = err[0] / diag[0];
  for (let i = 1; i < n; i++) {
    const m = diag[i] - off[i - 1] * cp[i - 1];
    cp[i] = off[i] / m;
    dp[i] = (err[i] - off[i - 1] * dp[i - 1]) / m;
  }
  lam[n - 1] = dp[n - 1];
  for (let i = n - 2; i >= 0; i--) lam[i] = dp[i] - cp[i] * lam[i + 1];
  for (let i = 0; i < n; i++) {
    const wa = w(i);
    const wb = w(i + 1);
    x[i] += wa * ux[i] * lam[i];
    y[i] += wa * uy[i] * lam[i];
    x[i + 1] -= wb * ux[i] * lam[i];
    y[i + 1] -= wb * uy[i] * lam[i];
  }
  return worst / rest;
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
