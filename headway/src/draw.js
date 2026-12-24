// The loop seen from above and the time-distance diagram.

import { STOPS } from './timetable.js';
import { position, waitingAt, isControl } from './route.js';
import { stopRecord, SPAN } from './waits.js';
import { formatClock, formatSpan } from './readout.js';

export const COLOURS = ['#b5382a', '#1f6f8b', '#6b4ba1', '#2b7540', '#8f5600', '#8a3367'];
const GROUND = '#f6f7f4';
const INK = '#22272d';
const MUTED = '#5c646c';
const RULE = '#cfd4d3';
const FONT = 'Georgia, "Times New Roman", serif';

export const LOOP = { cx: 450, cy: 212, half: 205, radius: 106 };
export const PILL = { w: 48, h: 19 };
export const WINDOW = SPAN;

// The point u stops along the loop, clockwise from the left end of the top
// side, with the unit normal pointing out of the loop.
export function trackPoint(u, { cx, cy, half, radius } = LOOP) {
  const straight = 2 * half;
  const bend = Math.PI * radius;
  let d = ((((u % STOPS) + STOPS) % STOPS) / STOPS) * 2 * (straight + bend);
  if (d < straight) return { x: cx - half + d, y: cy - radius, nx: 0, ny: -1 };
  d -= straight;
  if (d < bend) {
    const a = d / radius;
    return { x: cx + half + radius * Math.sin(a), y: cy - radius * Math.cos(a), nx: Math.sin(a), ny: -Math.cos(a) };
  }
  d -= bend;
  if (d < straight) return { x: cx + half - d, y: cy + radius, nx: 0, ny: 1 };
  const a = (d - straight) / radius;
  return { x: cx - half - radius * Math.sin(a), y: cy + radius * Math.cos(a), nx: -Math.sin(a), ny: Math.cos(a) };
}

// Where each bus is drawn. A bus that would cover another moves into the loop
// until it is clear of all those placed before it.
export function pillSpots(sim) {
  const placed = [];
  for (const bus of sim.buses) {
    const p = trackPoint(position(sim, bus));
    const step = Math.min((PILL.h + 7) / Math.max(1e-6, Math.abs(p.ny)), (PILL.w + 7) / Math.max(1e-6, Math.abs(p.nx)));
    let spot = { id: bus.id, x: p.x, y: p.y };
    const hits = () => placed.some((q) => Math.abs(q.x - spot.x) < PILL.w && Math.abs(q.y - spot.y) < PILL.h);
    for (let lane = 1; hits() && lane < 8; lane++) {
      spot = { id: bus.id, x: p.x - p.nx * step * lane, y: p.y - p.ny * step * lane };
    }
    placed.push(spot);
  }
  return placed;
}

const ROW = 5;
const ROWS = 8;
const PITCH = 8;

function drawQueue(ctx, p, count) {
  const shown = Math.min(count, ROW * ROWS);
  // Buses are wider than tall, so queues at the ends stand further back.
  const start = 20 + 15 * Math.abs(p.nx);
  ctx.fillStyle = INK;
  for (let i = 0; i < shown; i++) {
    const out = start + PITCH * Math.floor(i / ROW);
    const side = PITCH * ((i % ROW) - (ROW - 1) / 2);
    ctx.beginPath();
    ctx.arc(p.x + p.nx * out - p.ny * side, p.y + p.ny * out + p.nx * side, 2.9, 0, 2 * Math.PI);
    ctx.fill();
  }
  if (count > shown) {
    const out = start + PITCH * ROWS + 6;
    ctx.fillStyle = INK;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`+${count - shown}`, p.x + p.nx * (out + 8), p.y + p.ny * out + 5);
  }
}

export function drawLoop(ctx, sim) {
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, 900, 424);
  const { cx, cy, half, radius } = LOOP;
  ctx.beginPath();
  ctx.moveTo(cx - half, cy - radius);
  ctx.lineTo(cx + half, cy - radius);
  ctx.arc(cx + half, cy, radius, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(cx - half, cy + radius);
  ctx.arc(cx - half, cy, radius, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.lineWidth = 12;
  ctx.strokeStyle = RULE;
  ctx.stroke();

  for (let s = 0; s < STOPS; s++) {
    const p = trackPoint(s);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = MUTED;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    if (isControl(sim.settings, s)) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.strokeRect(p.x - 10, p.y - 10, 20, 20);
    }
    drawQueue(ctx, p, waitingAt(sim, s));
  }

  // In the corner, where neither buses nor queues reach.
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `30px ${FONT}`;
  ctx.fillText(formatClock(sim.time), 24, 42);
  ctx.textAlign = 'center';

  for (const spot of pillSpots(sim)) {
    const bus = sim.buses[spot.id];
    const left = spot.x - PILL.w / 2;
    const top = spot.y - PILL.h / 2;
    if (bus.state === 'held') {
      ctx.fillStyle = INK;
      ctx.fillRect(left - 3, top - 3, PILL.w + 6, PILL.h + 6);
    }
    ctx.fillStyle = COLOURS[spot.id];
    ctx.fillRect(left, top, PILL.w, PILL.h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(left + 2, top + 2, 15, PILL.h - 4);
    ctx.fillStyle = COLOURS[spot.id];
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(String(spot.id + 1), left + 9.5, spot.y + 5);
    ctx.fillStyle = '#ffffff';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(String(bus.aboard.length), left + 32, spot.y + 5);
  }
}

// The bus drawn under a point of the picture, or -1. A near miss counts when
// no bus is right under it.
export function pickBus(sim, x, y) {
  const spots = pillSpots(sim);
  for (const reach of [0, 6]) {
    const hit = spots.find((p) => Math.abs(p.x - x) <= PILL.w / 2 + reach && Math.abs(p.y - y) <= PILL.h / 2 + reach);
    if (hit) return hit.id;
  }
  return -1;
}

export const DIAGRAM = { left: 62, right: 886, top: 14, bottom: 272 };

// A bus's path up to now as line pieces in stops, cut where it passes from
// the last stop back to the first.
export function trailPieces(sim, bus, from) {
  const now = sim.time;
  const points = bus.trail.filter((p) => p.t <= now);
  points.push({ t: now, x: position(sim, bus) });
  const pieces = [];
  for (let i = 1; i < points.length; i++) {
    let [a, b] = [points[i - 1], points[i]];
    if (b.t < from) continue;
    if (a.t < from) a = { t: from, x: a.x + ((b.x - a.x) * (from - a.t)) / (b.t - a.t || 1) };
    const lap = Math.floor(a.x / STOPS + 1e-9);
    pieces.push([{ t: a.t, x: a.x - lap * STOPS }, { t: b.t, x: b.x - lap * STOPS }]);
  }
  return pieces;
}

function drawTimes(ctx, X, from, { right, bottom }) {
  ctx.textAlign = 'center';
  for (let t = Math.ceil(from / 1200) * 1200; t <= from + WINDOW; t += 1200) {
    ctx.beginPath();
    ctx.moveTo(X(t), bottom);
    ctx.lineTo(X(t), bottom + 5);
    ctx.stroke();
    if (X(t) < right - 12) ctx.fillText(formatClock(t), X(t), bottom + 21);
  }
}

export function drawDiagram(ctx, sim) {
  const { left, right, top, bottom } = DIAGRAM;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, 900, 304);
  const from = Math.max(0, sim.time - WINDOW);
  const X = (t) => left + ((right - left) * (t - from)) / WINDOW;
  const Y = (x) => bottom - ((bottom - top) * x) / STOPS;

  ctx.lineWidth = 1;
  ctx.strokeStyle = RULE;
  ctx.fillStyle = MUTED;
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'right';
  for (let s = 0; s <= STOPS; s++) {
    ctx.beginPath();
    ctx.moveTo(left, Y(s));
    ctx.lineTo(right, Y(s));
    ctx.stroke();
    if (s % 3 === 0) ctx.fillText(`stop ${(s % STOPS) + 1}`, left - 8, Y(s) + 5);
  }
  drawTimes(ctx, X, from, DIAGRAM);

  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (const bus of sim.buses) {
    ctx.strokeStyle = COLOURS[bus.id];
    ctx.beginPath();
    for (const [a, b] of trailPieces(sim, bus, from)) {
      ctx.moveTo(X(a.t), Y(a.x));
      ctx.lineTo(X(b.t), Y(b.x));
    }
    ctx.stroke();
  }
}

export const SAW = { left: 62, right: 886, top: 26, bottom: 232 };

// The height of the waiting chart, in seconds: ten-minute steps, so it does
// not twitch as the buses move.
export function sawTop({ calls, people }, atLeast) {
  const most = Math.max(atLeast, ...calls.map((c) => c.gap), ...people.map((p) => p.wait));
  return Math.ceil(most / 600) * 600;
}

// The wait of anyone who turns up at one stop at each moment: it falls to
// nothing as a bus comes and jumps back up as it goes. The dots are the
// people who did turn up.
export function drawWaits(ctx, sim, stop) {
  const { left, right, top, bottom } = SAW;
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, 0, 900, 264);
  const from = Math.max(0, sim.time - WINDOW);
  const record = stopRecord(sim, stop, from);
  const high = sawTop(record, 2 * sim.plan.gap);
  const X = (t) => left + ((right - left) * (t - from)) / WINDOW;
  const Y = (wait) => bottom - ((bottom - top) * wait) / high;

  ctx.lineWidth = 1;
  ctx.strokeStyle = RULE;
  ctx.fillStyle = MUTED;
  ctx.font = `14px ${FONT}`;
  ctx.textAlign = 'right';
  const step = high > 3600 ? 1800 : 600;
  for (let w = 0; w <= high; w += step) {
    ctx.beginPath();
    ctx.moveTo(left, Y(w));
    ctx.lineTo(right, Y(w));
    ctx.stroke();
    ctx.fillText(w ? `${w / 60} min` : '0', left - 8, Y(w) + 5);
  }
  drawTimes(ctx, X, from, SAW);

  for (const { t, empty, bus } of record.calls) {
    const start = Math.max(from, empty);
    ctx.fillStyle = '#dfe5e4';
    ctx.beginPath();
    ctx.moveTo(X(start), bottom);
    ctx.lineTo(X(start), Y(t - start));
    ctx.lineTo(X(t), bottom);
    ctx.fill();
    ctx.fillStyle = COLOURS[bus];
    ctx.fillRect(X(t) - 1.5, bottom - 10, 3, 10);
  }
  ctx.fillStyle = INK;
  for (const { came, wait } of record.people) {
    if (came < from) continue;
    ctx.beginPath();
    ctx.arc(X(came), Y(wait), 2.4, 0, 2 * Math.PI);
    ctx.fill();
  }

  const fair = sim.plan.gap / 2;
  ctx.strokeStyle = COLOURS[0];
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(left, Y(fair));
  ctx.lineTo(right, Y(fair));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS[0];
  ctx.fillText(`dashed: half the timetable's gap, ${formatSpan(fair)}`, left, 17);
}
