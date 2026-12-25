// The overtones of two notes set against each other, and the beat they make.

import { overtones, swell } from './beats.js';

export const WIDE = 900;
export const COMB = 250;
export const BEAT = 200;
export const SPAN = 2;
const GROUND = '#f7f5ef';
const INK = '#26231f';
const MUTED = '#665f55';
const RULE = '#d5cfc2';
const LOWER = '#1d5c78';
const UPPER = '#a3341f';
const FONT = '17px Georgia, "Times New Roman", serif';
const LEFT = 30;
const RIGHT = WIDE - 30;

// Both combs share one scale, long enough for the lower note's tenth overtone.
export const combX = (f, lower) => LEFT + ((RIGHT - LEFT) * f) / (lower * 10.4);

function label(ctx, string, x, y, colour = MUTED, align = 'left') {
  ctx.font = FONT;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(string, x, y);
}

function ground(ctx, height) {
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, WIDE, height);
}

export function drawCombs(ctx, interval, lower, off, names) {
  ground(ctx, COMB);
  const mid = COMB / 2;
  const sets = overtones(interval, lower, off);
  const line = (o, side, colour) => {
    const x = combX(o.f, lower);
    if (x > RIGHT) return;
    const tall = 20 + 68 * Math.sqrt(o.size);
    ctx.beginPath();
    ctx.moveTo(x, mid);
    ctx.lineTo(x, mid - side * tall);
    ctx.lineWidth = o.shared ? 5 : 2.5;
    ctx.strokeStyle = colour;
    ctx.stroke();
    if (o.n > 1) label(ctx, `×${o.n}`, x, mid - side * (tall + 14), colour, 'center');
  };
  const first = sets.lower.find((o) => o.shared);
  const partner = sets.upper.find((o) => o.shared);
  const [a, b] = [combX(first.f, lower), combX(partner.f, lower)];
  ctx.fillStyle = 'rgba(163, 52, 31, 0.13)';
  ctx.fillRect(Math.min(a, b) - 14, 12, Math.abs(a - b) + 28, COMB - 24);
  ctx.beginPath();
  ctx.moveTo(LEFT, mid);
  ctx.lineTo(RIGHT, mid);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = RULE;
  ctx.stroke();
  for (const o of sets.lower) line(o, 1, LOWER);
  for (const o of sets.upper) line(o, -1, UPPER);
  label(ctx, names[0], LEFT, 24, LOWER);
  label(ctx, names[1], LEFT, COMB - 24, UPPER);
}

// Loudness of the shared overtone over the next two seconds, from `phase` beats on.
export function drawBeat(ctx, interval, rate, phase) {
  ground(ctx, BEAT);
  const mid = 88;
  const high = 66;
  const x = (t) => LEFT + ((RIGHT - LEFT) * t) / SPAN;
  ctx.beginPath();
  // Two points a drawing unit, so even fast beats keep their shape.
  const steps = 2 * (RIGHT - LEFT);
  for (let i = 0; i <= steps; i++) {
    const t = (SPAN * i) / steps;
    ctx.lineTo(x(t), mid - high * swell(interval, phase + rate * t));
  }
  for (let i = steps; i >= 0; i--) {
    const t = (SPAN * i) / steps;
    ctx.lineTo(x(t), mid + high * swell(interval, phase + rate * t));
  }
  ctx.closePath();
  ctx.fillStyle = UPPER;
  ctx.fill();
  for (let t = 0; t <= SPAN; t += 0.5) {
    ctx.beginPath();
    ctx.moveTo(x(t), mid + high + 6);
    ctx.lineTo(x(t), mid + high + 14);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = MUTED;
    ctx.stroke();
    label(ctx, t ? `${t} s` : 'now', x(t), mid + high + 28, INK, t === SPAN ? 'right' : t ? 'center' : 'left');
  }
}

