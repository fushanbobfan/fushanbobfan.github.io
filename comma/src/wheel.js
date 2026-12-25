// The pictures: the stack of pure fifths on a pitch dial, and the circle of
// fifths with what each fifth and each major chord has given up.

import { NAMES, chordErrors, stacked } from './tuning.js';

export const SIZE = 480;
const C = SIZE / 2;
const GROUND = '#f7f5ef';
const INK = '#26231f';
const MUTED = '#665f55';
const RULE = '#d5cfc2';
const ACCENT = '#a3341f';
const FONT = 'Georgia, "Times New Roman", serif';
const TAU = 2 * Math.PI;

// Cents above C to an angle, clockwise from the top.
export const dialAngle = (cents) => (cents / 1200) * TAU - TAU / 4;
const spot = (angle, r) => [C + r * Math.cos(angle), C + r * Math.sin(angle)];

const KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
const DIAL = 176;

function text(ctx, string, x, y, { size = 18, weight = '', colour = INK, align = 'center' } = {}) {
  ctx.font = `${weight} ${size}px ${FONT}`.trim();
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(string, x, y);
}

function clear(ctx) {
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, SIZE, SIZE);
}

export function drawDial(ctx, count) {
  clear(ctx);
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(C, C, DIAL, 0, TAU);
  ctx.stroke();
  KEYS.forEach((name, i) => {
    const a = dialAngle(100 * i);
    ctx.beginPath();
    ctx.moveTo(...spot(a, DIAL - 7));
    ctx.lineTo(...spot(a, DIAL + 7));
    ctx.strokeStyle = MUTED;
    ctx.stroke();
    text(ctx, name, ...spot(a, DIAL + 30), { size: 20, colour: MUTED });
  });
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  for (let n = 0; n <= count; n++) ctx.lineTo(...spot(dialAngle(stacked(n)), DIAL));
  ctx.stroke();
  for (let n = 0; n <= count; n++) {
    const last = n === count && n > 0;
    ctx.beginPath();
    ctx.arc(...spot(dialAngle(stacked(n)), DIAL), last ? 7 : 4.5, 0, TAU);
    ctx.fillStyle = last ? ACCENT : INK;
    ctx.fill();
  }
  if (count === 12) {
    const from = dialAngle(0);
    const to = dialAngle(stacked(12));
    ctx.beginPath();
    ctx.moveTo(C, C);
    ctx.arc(C, C, DIAL, from, to);
    ctx.closePath();
    ctx.fillStyle = 'rgba(163, 52, 31, 0.28)';
    ctx.fill();
  }
}

// Relative luminance, as WCAG defines it.
const light = (rgb) => {
  const [r, g, b] = rgb.map((v) => (v <= 10 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// How far out of tune a colour says something is: pale for pure, dark red from
// 40 cents. The label is black or white, whichever stands out more.
export function tint(error) {
  const t = Math.min(1, Math.abs(error) / 40);
  const mix = (a, b) => Math.round(a + (b - a) * t);
  const rgb = [mix(233, 142), mix(226, 30), mix(206, 18)];
  return { fill: `rgb(${rgb.join(', ')})`, ink: light(rgb) > 0.179 ? '#000000' : '#ffffff' };
}

export const signed = (error) => {
  const e = Math.abs(error) < 0.05 ? 0 : error;
  if (!e) return 'pure';
  return `${e > 0 ? '+' : '−'}${Math.abs(e).toFixed(1)}`;
};

export const WHEEL = { nodes: 137, node: 33, inner: 180, outer: 228 };
const wheelAngle = (k) => (k / 12) * TAU - TAU / 4;

export function drawWheel(ctx, narrow, selected) {
  clear(ctx);
  for (let k = 0; k < 12; k++) {
    const { fifth, major } = chordErrors(narrow, k);
    const { fill, ink } = tint(fifth);
    const a = wheelAngle(k);
    const b = wheelAngle(k + 1);
    ctx.beginPath();
    ctx.arc(C, C, WHEEL.outer, a + 0.012, b - 0.012);
    ctx.arc(C, C, WHEEL.inner, b - 0.012, a + 0.012, true);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    text(ctx, signed(fifth), ...spot((a + b) / 2, (WHEEL.inner + WHEEL.outer) / 2), { colour: ink });

    const chord = tint(major);
    const [x, y] = spot(a, WHEEL.nodes);
    ctx.beginPath();
    ctx.arc(x, y, WHEEL.node, 0, TAU);
    ctx.fillStyle = chord.fill;
    ctx.fill();
    if (k === selected) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
    text(ctx, NAMES[k], x, y - 10, { size: 21, weight: 'bold', colour: chord.ink });
    text(ctx, signed(major), x, y + 13, { size: 17, colour: chord.ink });
  }
  text(ctx, 'outside: fifths', C, C - 14, { colour: MUTED });
  text(ctx, 'inside: major thirds', C, C + 12, { colour: MUTED });
}

// What is under a point: a chord, a fifth, or nothing.
export function pickWheel(x, y) {
  const r = Math.hypot(x - C, y - C);
  const turn = ((Math.atan2(y - C, x - C) + TAU / 4) / TAU) * 12;
  if (r >= WHEEL.inner && r <= WHEEL.outer) return { part: 'fifth', k: ((Math.floor(turn) % 12) + 12) % 12 };
  const k = ((Math.round(turn) % 12) + 12) % 12;
  const [cx, cy] = spot(wheelAngle(k), WHEEL.nodes);
  return Math.hypot(x - cx, y - cy) <= WHEEL.node ? { part: 'chord', k } : null;
}
