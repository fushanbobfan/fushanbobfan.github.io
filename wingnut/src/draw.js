// Canvas drawing: the spinning body and the trace of its spin. Geometry
// helpers are exported for the tests.

import { rotate } from './spin.js';

export const PARTS = {
  frame: '#33506e',
  strings: '#d8d2c2',
  grip: '#2b2f36',
  mark: '#c0392b',
  steel: '#9097a1',
  case: '#3a3e45',
  screen: '#1c3d5e',
  cover: '#2f7a5b',
};

// One colour per principal axis: smallest, middle, largest moment.
export const AXIS_COLOURS = ['#2874a6', '#b5522c', '#7a3e9d'];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Orthographic camera looking at the origin from `elev` above the floor
// plane, turned `yaw` about the vertical. World z is up on the screen.
export function makeView(width, height, scale, yaw, elev) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const ce = Math.cos(elev);
  const se = Math.sin(elev);
  const ox = width / 2;
  const oy = height / 2;
  return {
    toward: [-sy * ce, -cy * ce, se],
    project([x, y, z]) {
      const right = x * cy - y * sy;
      const depth = x * sy + y * cy;
      return [ox + scale * right, oy - scale * (z * ce + depth * se)];
    },
    depth: (p) => -p[0] * sy * ce - p[1] * cy * ce + p[2] * se,
  };
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, v * k)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const LIGHT = (() => {
  const v = [-0.35, -0.55, 0.76];
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
})();

// Convex polygon a clipped to convex polygon b (Sutherland-Hodgman); both
// in screen coordinates, either winding.
function clip(a, b) {
  let area = 0;
  for (let i = 0; i < b.length; i++) {
    const p = b[i];
    const q = b[(i + 1) % b.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const s = Math.sign(area) || 1;
  let out = a;
  for (let i = 0; i < b.length && out.length; i++) {
    const p = b[i];
    const q = b[(i + 1) % b.length];
    const side = (r) => s * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const next = [];
    for (let j = 0; j < out.length; j++) {
      const c = out[j];
      const d = out[(j + 1) % out.length];
      const sc = side(c);
      const sd = side(d);
      if (sc >= 0) next.push(c);
      if ((sc >= 0) !== (sd >= 0)) {
        const t = sc / (sc - sd);
        next.push([c[0] + t * (d[0] - c[0]), c[1] + t * (d[1] - c[1])]);
      }
    }
    out = next;
  }
  return out;
}

function centroidOf(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const c = p[0] * q[1] - q[0] * p[1];
    a += c;
    cx += (p[0] + q[0]) * c;
    cy += (p[1] + q[1]) * c;
  }
  if (Math.abs(a) < 1e-6) return null;
  return [cx / (3 * a), cy / (3 * a)];
}

// Depth toward the camera as an affine function of screen position, fitted
// through three of the face's corners.
function depthPlane(scr, depths) {
  const n = scr.length;
  const [i, j, k] = [0, Math.floor(n / 3), Math.floor((2 * n) / 3)];
  const [x0, y0] = scr[i];
  const [x1, y1] = scr[j];
  const [x2, y2] = scr[k];
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  if (Math.abs(det) < 1e-9) return null;
  const d1 = depths[j] - depths[i];
  const d2 = depths[k] - depths[i];
  const a = (d1 * (y2 - y0) - d2 * (y1 - y0)) / det;
  const b = (d2 * (x1 - x0) - d1 * (x2 - x0)) / det;
  return (x, y) => depths[i] + a * (x - x0) + b * (y - y0);
}

// Orders faces back to front. Where two faces overlap on screen, the one
// nearer the camera inside the overlap goes later; the rest keep the order of
// their mean depth. Faces that pierce one another, and rarely three or more
// that do not, can ask for a cycle; it is broken at the farthest face left.
export function paintOrder(faces) {
  const n = faces.length;
  const after = Array.from({ length: n }, () => []);
  const before = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const A = faces[i];
    for (let j = i + 1; j < n; j++) {
      const B = faces[j];
      if (A.box[2] <= B.box[0] || B.box[2] <= A.box[0] || A.box[3] <= B.box[1] || B.box[3] <= A.box[1]) continue;
      const c = centroidOf(clip(A.pts, B.pts));
      if (!c || !A.plane || !B.plane) continue;
      const da = A.plane(c[0], c[1]);
      const db = B.plane(c[0], c[1]);
      if (Math.abs(da - db) < 1e-9) continue;
      const [far, near] = da < db ? [i, j] : [j, i];
      after[far].push(near);
      before[near]++;
    }
  }
  const done = new Array(n).fill(false);
  const order = [];
  const byDepth = [...faces.keys()].sort((a, b) => faces[a].depth - faces[b].depth);
  while (order.length < n) {
    let pick = byDepth.find((k) => !done[k] && before[k] === 0);
    if (pick === undefined) pick = byDepth.find((k) => !done[k]);
    done[pick] = true;
    order.push(faces[pick]);
    for (const m of after[pick]) before[m]--;
  }
  return order;
}

// The faces that face the camera, in the order to paint them, each with its
// screen points and fill.
export function visibleFaces(body, q, view) {
  const out = [];
  body.faces.forEach((f, index) => {
    const n = rotate(q, f.normal);
    if (dot(n, view.toward) <= 0) return;
    const world = f.pts.map((p) => rotate(q, p));
    const depths = world.map((p) => view.depth(p));
    const depth = depths.reduce((s, d) => s + d, 0) / depths.length;
    const pts = world.map((p) => view.project(p));
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const light = 0.5 + 0.5 * Math.max(0, dot(n, LIGHT));
    out.push({
      index,
      depth,
      pts,
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      plane: depthPlane(pts, depths),
      fill: shade(PARTS[f.colour] || '#888888', light),
      net: !!f.net,
    });
  });
  return paintOrder(out);
}

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function arrow(ctx, from, to, colour, width) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0], to[1]);
  ctx.stroke();
  if (len < 12) return;
  const ux = dx / len;
  const uy = dy / len;
  ctx.beginPath();
  ctx.moveTo(to[0] + ux * 4, to[1] + uy * 4);
  ctx.lineTo(to[0] - ux * 11 - uy * 6, to[1] - uy * 11 + ux * 6);
  ctx.lineTo(to[0] - ux * 11 + uy * 6, to[1] - uy * 11 - ux * 6);
  ctx.closePath();
  ctx.fill();
}

export function sceneScale(width, height, body) {
  return (Math.min(width, height) * 0.42) / body.reach;
}

export function drawScene(ctx, width, height, body, sim, camera, colours) {
  ctx.clearRect(0, 0, width, height);
  const scale = sceneScale(width, height, body);
  const view = makeView(width, height, scale, camera.yaw, camera.elev);
  const { q, w } = sim.st;
  const R = body.reach;

  // Angular momentum: fixed in space, straight up. Drawn behind the body.
  arrow(ctx, view.project([0, 0, -1.08 * R]), view.project([0, 0, 1.12 * R]), colours.momentum, 2);

  ctx.lineJoin = 'round';
  for (const f of visibleFaces(body, q, view)) {
    poly(ctx, f.pts);
    ctx.globalAlpha = f.net ? 0.55 : 1;
    ctx.fillStyle = f.fill;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (!f.net) {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
  }

  // The axis it was spun about, through the body, with a bead on the end
  // that started out on top: launched turning about that axis' positive end.
  const e = [0, 0, 0];
  e[sim.axis] = 1;
  const tip = rotate(q, e.map((v) => v * 1.12 * R));
  const tail = rotate(q, e.map((v) => -v * 1.12 * R));
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = AXIS_COLOURS[sim.axis];
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(...view.project(tail));
  ctx.lineTo(...view.project(tip));
  ctx.stroke();
  ctx.setLineDash([]);
  const end = view.project(sim.upEnd < 0 ? tail : tip);
  ctx.fillStyle = AXIS_COLOURS[sim.axis];
  ctx.beginPath();
  ctx.arc(end[0], end[1], 6, 0, 2 * Math.PI);
  ctx.fill();

  // Angular velocity, as long as the body's reach at the launch rate.
  const wn = Math.hypot(...w);
  if (wn > 0) {
    const k = (0.95 * R) / sim.rate;
    arrow(ctx, view.project([0, 0, 0]), view.project(rotate(q, w.map((v) => v * k))), colours.omega, 3);
  }
}

// Plot geometry: time across, spin along each axis (as a share of the launch
// rate) up the side.
export function plotView(width, height, t1, window) {
  const left = 58;
  const right = width - 14;
  const top = 14;
  const bottom = height - 30;
  return {
    left, right, top, bottom,
    x: (t) => left + ((t - (t1 - window)) / window) * (right - left),
    y: (v) => top + ((1.05 - v) / 2.1) * (bottom - top),
  };
}

export function drawPlot(ctx, width, height, sim, colours) {
  ctx.clearRect(0, 0, width, height);
  const t1 = Math.max(sim.window, sim.st.t);
  const pv = plotView(width, height, t1, sim.window);
  ctx.font = '12px Georgia, serif';
  ctx.lineWidth = 1;
  ctx.strokeStyle = colours.rule;
  ctx.fillStyle = colours.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const v of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(pv.left, pv.y(v));
    ctx.lineTo(pv.right, pv.y(v));
    ctx.stroke();
    ctx.fillText(v === 0 ? '0' : v > 0 ? '+100%' : '−100%', pv.left - 8, pv.y(v));
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let s = Math.ceil(t1 - sim.window); s <= t1; s++) {
    ctx.fillText(`${s} s`, pv.x(s), pv.bottom + 8);
  }
  // Flips, as faint ticks.
  ctx.strokeStyle = colours.flip;
  for (const t of sim.flips) {
    if (t < t1 - sim.window) continue;
    ctx.beginPath();
    ctx.moveTo(pv.x(t), pv.top);
    ctx.lineTo(pv.x(t), pv.bottom);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = AXIS_COLOURS[k];
    ctx.lineWidth = k === sim.axis ? 2.5 : 1.5;
    ctx.beginPath();
    sim.trace.forEach((s, i) => {
      const x = pv.x(s.t);
      const y = pv.y(s.w[k] / sim.rate);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  return pv;
}

// The momentum sphere seen from outside, with the body's principal axes, a
// family of polhodes, the separatrix and the path the momentum is taking.
export function sphereScale(width, height) {
  return Math.min(width, height) * 0.35;
}

function strokeOnSphere(ctx, view, pts, front, back) {
  // Splits a path on the sphere into runs on the near and far sides.
  let run = [];
  let side = null;
  const flush = () => {
    if (run.length > 1) {
      const style = side ? front : back;
      if (style) {
        ctx.strokeStyle = style.colour;
        ctx.lineWidth = style.width;
        ctx.setLineDash(style.dash || []);
        ctx.beginPath();
        run.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.stroke();
      }
    }
  };
  for (const u of pts) {
    const s = view.depth(u) >= 0;
    const p = view.project(u);
    if (side !== null && s !== side) {
      run.push(p);
      flush();
      run = [p];
    } else {
      run.push(p);
    }
    side = s;
  }
  flush();
  ctx.setLineDash([]);
}

export function drawSphere(ctx, width, height, sphere, path, camera, colours) {
  ctx.clearRect(0, 0, width, height);
  const scale = sphereScale(width, height);
  const view = makeView(width, height, scale, camera.yaw, camera.elev);
  ctx.fillStyle = colours.sphere;
  ctx.strokeStyle = colours.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, scale, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();

  const faint = { colour: colours.rule, width: 1, dash: [3, 4] };
  // Far side first, then the near side over it.
  for (const pass of ['back', 'front']) {
    for (const loop of sphere.loops) {
      strokeOnSphere(ctx, view, loop, pass === 'front' ? { colour: colours.muted, width: 1 } : null, pass === 'back' ? faint : null);
    }
    for (const loop of sphere.separatrix) {
      strokeOnSphere(
        ctx, view, loop,
        pass === 'front' ? { colour: colours.separatrix, width: 2.5 } : null,
        pass === 'back' ? { colour: colours.separatrix, width: 1.2, dash: [4, 4] } : null,
      );
    }
    if (pass === 'back') {
      ctx.font = '13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let k = 0; k < 3; k++) {
        for (const s of [1, -1]) {
          const e = [0, 0, 0];
          e[k] = s;
          const near = view.depth(e) >= 0;
          const a = view.project(e);
          const b = view.project(e.map((v) => v * 1.18));
          ctx.globalAlpha = near ? 1 : 0.4;
          ctx.strokeStyle = AXIS_COLOURS[k];
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.stroke();
          ctx.fillStyle = AXIS_COLOURS[k];
          ctx.beginPath();
          ctx.arc(a[0], a[1], 4, 0, 2 * Math.PI);
          ctx.fill();
          if (s > 0) {
            const c = view.project(e.map((v) => v * 1.4));
            ctx.fillText(['smallest', 'middle', 'largest'][k], c[0], c[1]);
          }
          ctx.globalAlpha = 1;
        }
      }
    }
  }
  if (path.length > 1) {
    strokeOnSphere(ctx, view, path, { colour: colours.omega, width: 3 }, { colour: colours.omega, width: 1.5, dash: [2, 3] });
    const now = path[path.length - 1];
    const p = view.project(now);
    ctx.fillStyle = colours.omega;
    ctx.globalAlpha = view.depth(now) >= 0 ? 1 : 0.45;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  return { view, scale };
}
