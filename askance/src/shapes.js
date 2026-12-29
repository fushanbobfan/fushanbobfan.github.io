// Pictures made of strokes and filled outlines, in the units of the picture: u from 0 to 1 across,
// v from 0 to RISE upwards. Everything ends up as closed outlines whose points lie close together,
// so that each can be bent point by point.
import { RISE } from './optics.js';
import { AWAY, CARD } from './slant.js';

export const INKS = { ink: '#22262b', red: '#c8372d', orange: '#e58a1f', green: '#2f8a57', blue: '#2563a8' };
export const PEN = 0.045;
const CLOSE = 0.02;

// Outlines with no two neighbouring points further apart than `gap`.
export function fine(points, gap = CLOSE) {
  const out = [];
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    const parts = Math.max(1, Math.ceil(Math.hypot(nx - x, ny - y) / gap));
    for (let k = 0; k < parts; k++) out.push([x + ((nx - x) * k) / parts, y + ((ny - y) * k) / parts]);
  });
  return out;
}

export function round(u, v, ru, rv = ru, from = 0, to = 360, parts = 90) {
  const points = [];
  for (let i = 0; i <= parts; i++) {
    const a = ((from + ((to - from) * i) / parts) * Math.PI) / 180;
    points.push([u + ru * Math.cos(a), v + rv * Math.sin(a)]);
  }
  return points;
}

// A shape is { points, colour, fill } or { points, colour, width }. The parts of a stroke all run
// the same way round, so that where they overlap in one path they do not cancel out.
export function outlines({ points, fill, width = PEN }) {
  if (fill) return [fine(points)];
  const half = width / 2;
  const parts = points.map(([u, v]) => round(u, v, half, half, 0, 337.5, 15));
  for (let i = 1; i < points.length; i++) {
    const [[au, av], [bu, bv]] = [points[i - 1], points[i]];
    const length = Math.hypot(bu - au, bv - av);
    if (length < 1e-9) continue;
    const [nu, nv] = [(-(bv - av) / length) * half, ((bu - au) / length) * half];
    parts.push(fine([[au - nu, av - nv], [bu - nu, bv - nv], [bu + nu, bv + nv], [au + nu, av + nv]]));
  }
  return parts;
}

const fill = (colour, points) => ({ points, colour: INKS[colour], fill: true });
const line = (colour, points, width = PEN) => ({ points, colour: INKS[colour], width });

function cat() {
  const whisker = (side, dv) => line('ink', [[0.5 + side * 0.2, 0.52 + dv * 0.3], [0.5 + side * 0.47, 0.53 + dv]], 0.018);
  return [
    fill('orange', [[0.12, 0.75], [0.14, 1.25], [0.46, 0.98]]),
    fill('orange', [[0.88, 0.75], [0.86, 1.25], [0.54, 0.98]]),
    fill('red', [[0.19, 0.95], [0.19, 1.15], [0.33, 1.0]]),
    fill('red', [[0.81, 0.95], [0.81, 1.15], [0.67, 1.0]]),
    fill('orange', round(0.5, 0.62, 0.42, 0.44)),
    fill('green', round(0.33, 0.74, 0.1, 0.085)),
    fill('green', round(0.67, 0.74, 0.1, 0.085)),
    fill('ink', round(0.33, 0.74, 0.028, 0.08)),
    fill('ink', round(0.67, 0.74, 0.028, 0.08)),
    fill('ink', [[0.44, 0.57], [0.56, 0.57], [0.5, 0.5]]),
    line('ink', round(0.42, 0.47, 0.08, 0.08, 180, 360, 16), 0.028),
    line('ink', round(0.58, 0.47, 0.08, 0.08, 180, 360, 16), 0.028),
    ...[-0.08, 0, 0.08].flatMap((dv) => [whisker(-1, dv), whisker(1, dv)]),
  ];
}

function grid() {
  const lines = [];
  for (let i = 0; i <= 6; i++) lines.push(line(i === 3 ? 'red' : 'ink', [[0.02 + 0.16 * i, 0.02], [0.02 + 0.16 * i, RISE - 0.03]], 0.02));
  for (let j = 0; j <= 8; j++) lines.push(line('ink', [[0.02, 0.02 + 0.16 * j], [0.98, 0.02 + 0.16 * j]], 0.02));
  return lines;
}

const LETTERS = {
  L: [[[0, 1], [0, 0], [0.7, 0]]],
  O: [round(0.4, 0.5, 0.4, 0.5)],
  K: [[[0, 0], [0, 1]], [[0.75, 1], [0, 0.42]], [[0.25, 0.62], [0.8, 0]]],
  U: [[[0, 1], [0, 0.4], ...round(0.4, 0.4, 0.4, 0.4, 180, 360, 20), [0.8, 1]]],
  P: [[[0, 0], [0, 1], [0.4, 1], ...round(0.45, 0.73, 0.33, 0.27, 90, -90, 20), [0, 0.46]]],
};
const write = (word, colour, u, v, size) => [...word].flatMap((letter, i) => (
  LETTERS[letter].map((points) => line(colour, points.map(([x, y]) => [u + (i * 1.12 + x) * size, v + y * size * 1.7], size), 0.05))
));

// A parcel as an eye 25 cm above the desk sees it, one corner touching the line the picture stands on.
function parcel() {
  const size = 5.4;
  const high = 25;
  const turn = (38 * Math.PI) / 180;
  // From steps along its left side, its right side and upwards to the picture.
  const seen = ([left, right, up]) => {
    const x = size * (right * Math.cos(turn) - left * Math.sin(turn)) - 0.5;
    const y = size * (right * Math.sin(turn) + left * Math.cos(turn));
    const nearer = AWAY / (AWAY + y);
    return [0.5 + (x * nearer) / CARD, (high + (up * size - high) * nearer) / CARD];
  };
  const face = (colour, corners) => ({ points: corners.map(seen), colour, fill: true });
  const [from, to] = [0.4, 0.6];
  return [
    face('#8f6237', [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]),
    face('#b98a57', [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]]),
    face('#dcb47f', [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]),
    face('#9c2a22', [[from, 0, 0], [to, 0, 0], [to, 0, 1], [from, 0, 1]]),
    face('#c8372d', [[0, from, 0], [0, to, 0], [0, to, 1], [0, from, 1]]),
    face('#e0574b', [[from, 0, 1], [to, 0, 1], [to, 1, 1], [from, 1, 1]]),
    face('#e0574b', [[0, from, 1], [1, from, 1], [1, to, 1], [0, to, 1]]),
  ];
}

export const PICTURES = {
  cat: { name: 'Cat', shapes: cat() },
  words: { name: 'Words', shapes: [...write('LOOK', 'blue', 0.05, 0.76, 0.21), ...write('UP', 'red', 0.25, 0.14, 0.27)] },
  grid: { name: 'Grid', shapes: grid() },
  parcel: { name: 'Parcel', shapes: parcel() },
  blank: { name: 'Blank', shapes: [] },
};
