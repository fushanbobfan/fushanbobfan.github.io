// Drawing the posts, the chain, the two reference curves and the pulls.

import { niceLength } from './view.js';

export const COLORS = {
  background: '#f7f4ee',
  post: '#6b5a48',
  chain: '#2e3440',
  chainEdge: '#4c566a',
  catenary: '#c0392b',
  parabola: '#2874a6',
  pull: '#1e8449',
  text: '#3b3b3b',
  grid: 'rgba(0,0,0,0.06)',
};

export function clear(ctx, view) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, view.width, view.height);
}

export function drawGrid(ctx, view) {
  const step = niceLength(90 / view.scale);
  const tl = view.toWorld(0, 0);
  const br = view.toWorld(view.width, view.height);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(tl.x / step) * step; x <= br.x; x += step) {
    const p = view.toPx(x, 0).x;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, view.height);
  }
  for (let y = Math.ceil(br.y / step) * step; y <= tl.y; y += step) {
    const p = view.toPx(0, y).y;
    ctx.moveTo(0, p);
    ctx.lineTo(view.width, p);
  }
  ctx.stroke();
  return step;
}

export function drawScaleBar(ctx, view, length, label) {
  const px = length * view.scale;
  const x = view.width - 24 - px;
  const y = view.height - 20;
  // A patch of background keeps the bar readable when a post runs behind it.
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(x - 10, y - 26, px + 20, 34);
  ctx.strokeStyle = COLORS.text;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y);
  ctx.lineTo(x + px, y);
  ctx.lineTo(x + px, y - 5);
  ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + px / 2, y - 8);
}

export function drawPost(ctx, view, P, active) {
  const p = view.toPx(P.x, P.y);
  ctx.strokeStyle = COLORS.post;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x, view.height);
  ctx.stroke();
  ctx.fillStyle = active ? '#e67e22' : COLORS.post;
  ctx.beginPath();
  ctx.arc(p.x, p.y, active ? 9 : 7, 0, Math.PI * 2);
  ctx.fill();
}

// Sample a curve y(x) over [x1, x2] and stroke it.
export function drawCurve(ctx, view, y, x1, x2, { color, dash = [], width = 2 }) {
  const n = 200;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    const p = view.toPx(x, y(x));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

// Links alternate between one seen face-on (an open oval) and one seen
// edge-on (a short bar), as a real chain's links do. When links are too
// small on screen to read, the chain is drawn as a line through its joints.
export function drawChain(ctx, view, chain) {
  const { n, x, y } = chain;
  const linkPx = chain.rest * view.scale;
  if (linkPx < 7) {
    ctx.strokeStyle = COLORS.chain;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = view.toPx(x[i], y[i]);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    return 'line';
  }
  for (let i = 0; i < n; i++) {
    const a = view.toPx(x[i], y[i]);
    const b = view.toPx(x[i + 1], y[i + 1]);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (i % 2 === 0) {
      ctx.strokeStyle = COLORS.chain;
      ctx.lineWidth = Math.max(1.5, linkPx * 0.12);
      ctx.beginPath();
      ctx.ellipse(mx, my, len * 0.62, Math.max(2, linkPx * 0.26), angle, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = COLORS.chainEdge;
      ctx.lineWidth = Math.max(2, linkPx * 0.2);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - (Math.cos(angle) * len * 0.62), my - (Math.sin(angle) * len * 0.62));
      ctx.lineTo(mx + (Math.cos(angle) * len * 0.62), my + (Math.sin(angle) * len * 0.62));
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
  return 'links';
}

// An arrow from a support along the chain's pull on it, its length in
// proportion to the pull, labelled with the pull as a multiple of the weight.
export function drawPull(ctx, view, P, slope, pull, pxPerWeight, side) {
  const p = view.toPx(P.x, P.y);
  // Direction from the support into the chain, in world space (y up).
  const dir = side === 'left' ? { x: 1, y: slope } : { x: -1, y: -slope };
  const norm = Math.hypot(dir.x, dir.y);
  const ux = dir.x / norm;
  const uy = -dir.y / norm;
  const len = Math.min(160, Math.max(14, pull * pxPerWeight));
  const tip = { x: p.x + ux * len, y: p.y + uy * len };
  ctx.strokeStyle = COLORS.pull;
  ctx.fillStyle = COLORS.pull;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  const head = 10;
  const ang = Math.atan2(uy, ux);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(tip.x - head * Math.cos(ang - 0.4), tip.y - head * Math.sin(ang - 0.4));
  ctx.lineTo(tip.x - head * Math.cos(ang + 0.4), tip.y - head * Math.sin(ang + 0.4));
  ctx.closePath();
  ctx.fill();
  // The label sits outside the post, above its top, so the two labels
  // never meet however close the posts are.
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = side === 'left' ? 'right' : 'left';
  ctx.fillText(`${pull >= 10 ? pull.toFixed(0) : pull.toFixed(2)} W`, p.x + (side === 'left' ? -10 : 10), p.y - 10);
  return len;
}
