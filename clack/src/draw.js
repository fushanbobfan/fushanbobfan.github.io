import { pushBursts } from './readout.js';

// Canvas drawing: the cradle, the forces through each contact during the last
// impact, and each ball's speed before and after it.

export const MAX_LIFT = (60 * Math.PI) / 180;
const FONT = '13px Georgia, "Times New Roman", serif';

// World metres to canvas pixels, fitting the widest swing and the frame.
export function layout(c, width, height) {
  const half = (c.pivots[c.n - 1] - c.pivots[0]) / 2 + c.length * Math.sin(MAX_LIFT) + c.radius * 1.5;
  const tall = c.length + c.radius * 3;
  const scale = Math.min((width - 40) / (2 * half), (height - 60) / tall);
  return { scale, ox: width / 2, oy: 34 };
}

export function toCanvas(view, x, y) {
  return { x: view.ox + x * view.scale, y: view.oy - y * view.scale };
}

export function toWorld(view, px, py) {
  return { x: (px - view.ox) / view.scale, y: (view.oy - py) / view.scale };
}

// The ball under a canvas point, or -1.
export function ballAt(c, view, px, py, slack = 6) {
  const { x, y } = toWorld(view, px, py);
  const reach = c.radius + slack / view.scale;
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < c.n; i++) {
    const bx = c.pivots[i] + c.length * Math.sin(c.theta[i]);
    const by = -c.length * Math.cos(c.theta[i]);
    const d = Math.hypot(x - bx, y - by);
    if (d <= reach && d < bestD) {
      best = i;
      bestD = d;
    }
  }
  return best;
}

// The string angle that puts ball i under the pointer's x, kept within the lift limit.
export function angleUnder(c, view, i, px) {
  const { x } = toWorld(view, px, 0);
  const s = Math.max(-Math.sin(MAX_LIFT), Math.min(Math.sin(MAX_LIFT), (x - c.pivots[i]) / c.length));
  return Math.asin(s);
}

export function drawCradle(ctx, c, view, p, held = -1) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const top = toCanvas(view, 0, 0).y;
  const left = toCanvas(view, c.pivots[0], 0).x - view.scale * c.length * 0.75;
  const right = toCanvas(view, c.pivots[c.n - 1], 0).x + view.scale * c.length * 0.75;
  const floor = toCanvas(view, 0, -c.length - c.radius * 2.2).y;
  ctx.fillStyle = p.base;
  ctx.fillRect(left - 20, floor, right - left + 40, 10);
  ctx.strokeStyle = p.frame;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left, floor);
  ctx.lineTo(left, top);
  ctx.lineTo(right, top);
  ctx.lineTo(right, floor);
  ctx.stroke();

  const r = c.radius * view.scale;
  for (let i = 0; i < c.n; i++) {
    const pivot = toCanvas(view, c.pivots[i], 0);
    const ball = toCanvas(view, c.pivots[i] + c.length * Math.sin(c.theta[i]), -c.length * Math.cos(c.theta[i]));
    ctx.strokeStyle = p.string;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
    const shine = ctx.createRadialGradient(ball.x - r * 0.35, ball.y - r * 0.4, r * 0.1, ball.x, ball.y, r);
    shine.addColorStop(0, p.shine);
    shine.addColorStop(1, i === held ? p.accent : (p[c.materials?.[i]] || p.steel));
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

function axes(ctx, box, p, xLabel, yLabel) {
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(box.x, box.y);
  ctx.lineTo(box.x, box.y + box.h);
  ctx.lineTo(box.x + box.w, box.y + box.h);
  ctx.stroke();
  ctx.fillStyle = p.muted;
  ctx.font = FONT;
  ctx.textAlign = 'right';
  ctx.fillText(xLabel, box.x + box.w, box.y + box.h + 36);
  ctx.textAlign = 'left';
  ctx.fillText(yLabel, box.x, box.y - 8);
}

function message(ctx, p, text) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = p.muted;
  ctx.font = FONT;
  ctx.textAlign = 'center';
  ctx.fillText(text, width / 2, height / 2);
}

// Contact colours run from the first pair to the last.
const PAIR_COLOURS = ['#2b7bb9', '#3a9a5b', '#d08a1e', '#c2412d', '#8a4fb5', '#6b7780', '#a3842c'];
export function pairColour(i) {
  return PAIR_COLOURS[i % PAIR_COLOURS.length];
}

export function forceFrame(samples, width, height) {
  const tMax = pushBursts(samples).end;
  let fMax = 0;
  for (const s of samples) for (const f of s.f) fMax = Math.max(fMax, f);
  return {
    box: { x: 56, y: 28, w: width - 76, h: height - 84 },
    tMax: Math.max(tMax * 1.08, 1e-6),
    fMax: Math.max(fMax * 1.1, 1e-6),
  };
}

export function drawForces(ctx, episode, mode, p) {
  if (mode !== 'hertz') {
    message(ctx, p, 'Instant bounces take no time, so there is no force to plot.');
    return null;
  }
  if (!episode) {
    message(ctx, p, 'Let the balls meet to see the push run through them.');
    return null;
  }
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const frame = forceFrame(episode.samples, width, height);
  const { box, tMax, fMax } = frame;
  axes(ctx, box, p, 'time since the first touch (µs)', 'force between neighbours (N)');
  ctx.fillStyle = p.muted;
  ctx.font = FONT;
  ctx.textAlign = 'right';
  for (const frac of [0, 0.5, 1]) {
    const y = box.y + box.h * (1 - frac);
    ctx.fillText((fMax * frac).toFixed(0), box.x - 6, y + 4);
  }
  ctx.textAlign = 'center';
  for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
    ctx.fillText((tMax * frac * 1e6).toFixed(0), box.x + box.w * frac, box.y + box.h + 16);
  }
  const pairs = episode.samples.length ? episode.samples[0].f.length : 0;
  for (let k = 0; k < pairs; k++) {
    ctx.strokeStyle = pairColour(k);
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (const s of episode.samples) {
      if (s.t > tMax) break;
      const x = box.x + (box.w * s.t) / tMax;
      const y = box.y + box.h * (1 - s.f[k] / fMax);
      if (started) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      started = true;
    }
    ctx.stroke();
    ctx.fillStyle = pairColour(k);
    ctx.textAlign = 'right';
    ctx.fillText(`${k + 1}–${k + 2}`, box.x + box.w - 34 * (pairs - 1 - k), box.y - 8);
  }
  return frame;
}

// Each ball's speed before (outline) and after (filled) the impact, in units
// of the fastest incoming ball; positive is to the right.
export function splitFrame(summary, width, height) {
  const top = Math.max(1.2, ...summary.ratios.map((r) => Math.abs(r) * 1.1));
  return { box: { x: 48, y: 24, w: width - 64, h: height - 60 }, top };
}

export function drawSplit(ctx, summary, p) {
  if (!summary) {
    message(ctx, p, 'Each ball\'s speed before and after the next impact shows here.');
    return null;
  }
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const frame = splitFrame(summary, width, height);
  const { box, top } = frame;
  const zero = box.y + box.h / 2;
  const yOf = (r) => zero - (r / top) * (box.h / 2);
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(box.x, zero);
  ctx.lineTo(box.x + box.w, zero);
  ctx.stroke();
  ctx.setLineDash([3, 4]);
  for (const r of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(box.x, yOf(r));
    ctx.lineTo(box.x + box.w, yOf(r));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = p.muted;
  ctx.font = FONT;
  ctx.textAlign = 'right';
  ctx.fillText('+v', box.x - 6, yOf(1) + 4);
  ctx.fillText('0', box.x - 6, zero + 4);
  ctx.fillText('−v', box.x - 6, yOf(-1) + 4);
  const n = summary.ratios.length;
  const slot = box.w / n;
  const bar = Math.min(26, slot / 3);
  ctx.textAlign = 'center';
  for (let i = 0; i < n; i++) {
    const cx = box.x + slot * (i + 0.5);
    ctx.strokeStyle = p.muted;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - bar - 2, Math.min(zero, yOf(summary.before[i])), bar, Math.abs(yOf(summary.before[i]) - zero));
    ctx.fillStyle = p.accent;
    ctx.fillRect(cx + 2, Math.min(zero, yOf(summary.ratios[i])), bar, Math.abs(yOf(summary.ratios[i]) - zero));
    ctx.fillStyle = p.muted;
    ctx.fillText(`ball ${i + 1}`, cx, box.y + box.h + 18);
    ctx.fillText(summary.ratios[i].toFixed(2), cx, box.y + box.h + 34);
  }
  return frame;
}

// Stacked bands, ball 1 at the bottom: each ball's share of the starting
// energy over time. The top edge is the energy still swinging.
export function historyFrame(history, width, height) {
  const { times } = history;
  const first = times.length ? times[0] : 0;
  const last = times.length ? times[times.length - 1] : 0;
  return {
    box: { x: 48, y: 30, w: width - 64, h: height - 72 },
    t0: first,
    t1: Math.max(last, first + 10),
  };
}

export function drawHistory(ctx, history, p) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  if (history.times.length < 2) {
    message(ctx, p, 'Let go to see where the energy goes over many swings.');
    return null;
  }
  const frame = historyFrame(history, width, height);
  const { box, t0, t1 } = frame;
  axes(ctx, box, p, 'time (s)', 'share of the starting energy in each ball');
  const xOf = (t) => box.x + (box.w * (t - t0)) / (t1 - t0);
  const yOf = (v) => box.y + box.h * (1 - Math.min(1, v));
  ctx.fillStyle = p.muted;
  ctx.font = FONT;
  ctx.textAlign = 'right';
  for (const v of [0, 0.5, 1]) ctx.fillText(`${Math.round(v * 100)}%`, box.x - 6, yOf(v) + 4);
  ctx.textAlign = 'center';
  const step = t1 - t0 > 20 ? 5 : 2;
  for (let t = Math.ceil(t0 / step) * step; t <= t1 + 1e-9; t += step) ctx.fillText(String(t), xOf(t), box.y + box.h + 16);
  const n = history.n;
  const below = new Float64Array(history.times.length);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = pairColour(i);
    ctx.beginPath();
    history.times.forEach((t, k) => {
      const x = xOf(t);
      const y = yOf(below[k] + history.shares[k][i]);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    for (let k = history.times.length - 1; k >= 0; k--) ctx.lineTo(xOf(history.times[k]), yOf(below[k]));
    ctx.closePath();
    ctx.fill();
    history.times.forEach((_, k) => {
      below[k] += history.shares[k][i];
    });
    ctx.textAlign = 'right';
    ctx.fillText(`ball ${i + 1}`, box.x + box.w - 52 * (n - 1 - i), box.y - 10);
  }
  return frame;
}
