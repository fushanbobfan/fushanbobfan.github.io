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

// The faces that face the camera, farthest first, each with its screen
// points and fill.
export function visibleFaces(body, q, view) {
  const out = [];
  for (const f of body.faces) {
    const n = rotate(q, f.normal);
    if (dot(n, view.toward) <= 0) continue;
    const world = f.pts.map((p) => rotate(q, p));
    const depth = world.reduce((s, p) => s + view.depth(p), 0) / world.length;
    const light = 0.5 + 0.5 * Math.max(0, dot(n, LIGHT));
    out.push({ depth, pts: world.map((p) => view.project(p)), fill: shade(PARTS[f.colour] || '#888888', light), net: !!f.net });
  }
  return out.sort((a, b) => a.depth - b.depth);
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
  const end = view.project(tip);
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
