import { positionAt } from './race.js';
import { speedText } from './story.js';

// Where the course and the table go: side by side on a wide canvas, the
// table under the course on a tall one.
export function raceLayout(w, h) {
  if (h > w) {
    const top = h * 0.5;
    return { area: { x: 20, y: 34, w: w - 40, h: top - 60 }, tx: 20, ty: top };
  }
  const table = w * 0.42;
  return { area: { x: 20, y: 34, w: w - table - 40, h: h - 68 }, tx: w - table, ty: 0 };
}

// Minutes and seconds, or a dash for a boat that never gets there.
export function clock(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`;
}

// The course from above: start, mark, each boat's zigzag, how far it has got
// at time `t`, and a table of the angles, speeds and finishing times.
// `data` = { boats: [{ name, race, colour }], t, upwind, distance }.
export function drawRace(ctx, w, h, data, colours) {
  const { boats, t, upwind, distance } = data;
  const c = colours;
  ctx.clearRect(0, 0, w, h);
  ctx.font = '13px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const { area, tx, ty } = raceLayout(w, h);
  const racing = boats.filter((b) => b.race.speed > 0 && Number.isFinite(b.race.time));
  const across = Math.max(1, ...racing.map((b) => Math.abs(b.race.path[0].dx)));
  const k = Math.min(area.h / distance, area.w / 2 / across);
  const cx = area.x + area.w / 2;
  const startY = upwind ? area.y + area.h : area.y;
  const toCanvas = (x, y) => [cx + x * k, startY - y * k];

  // The wind, and the line straight from start to mark.
  ctx.fillStyle = c.wind;
  ctx.textAlign = 'left';
  ctx.fillText('wind ↓', 12, 16);
  const mark = toCanvas(0, upwind ? distance : -distance);
  const start = toCanvas(0, 0);
  ctx.strokeStyle = c.rule;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 5]);
  ctx.beginPath();
  ctx.moveTo(start[0], start[1]);
  ctx.lineTo(mark[0], mark[1]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(mark[0], mark[1], 6, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = c.ink;
  ctx.textAlign = 'left';
  ctx.fillText('mark', mark[0] + 10, mark[1]);
  ctx.fillRect(start[0] - 30, start[1] - 1, 60, 2);
  ctx.fillText('start', start[0] + 36, start[1]);

  for (const b of racing) {
    const r = b.race;
    // The whole zigzag, faint, then the part sailed so far.
    const corner = toCanvas(r.path[0].dx, r.path[0].dy);
    ctx.strokeStyle = b.colour;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    ctx.lineTo(corner[0], corner[1]);
    ctx.lineTo(mark[0], mark[1]);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const p = positionAt(r, t);
    const now = toCanvas(p.x, p.y);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    if (p.leg > 0) ctx.lineTo(corner[0], corner[1]);
    ctx.lineTo(now[0], now[1]);
    ctx.stroke();
    // The boat, a small arrowhead along its heading (y is up on the course).
    const leg = r.path[p.leg];
    const len = Math.hypot(leg.dx, leg.dy) || 1;
    const f = [leg.dx / len, -leg.dy / len];
    const n = [-f[1], f[0]];
    ctx.fillStyle = b.colour;
    ctx.beginPath();
    ctx.moveTo(now[0] + f[0] * 9, now[1] + f[1] * 9);
    ctx.lineTo(now[0] - f[0] * 6 + n[0] * 5, now[1] - f[1] * 6 + n[1] * 5);
    ctx.lineTo(now[0] - f[0] * 6 - n[0] * 5, now[1] - f[1] * 6 - n[1] * 5);
    ctx.closePath();
    ctx.fill();
  }

  // The table.
  ctx.fillStyle = c.ink;
  ctx.textAlign = 'left';
  ctx.fillText(`${upwind ? 'Upwind' : 'Downwind'}, ${distance} m to the mark`, tx, ty + 22);
  ctx.fillStyle = c.muted;
  ctx.fillText(`after ${clock(t)}`, tx, ty + 44);
  let y = ty + 78;
  for (const b of boats) {
    const r = b.race;
    const finished = r.time <= t;
    ctx.fillStyle = b.colour;
    ctx.fillRect(tx, y - 7, 14, 14);
    ctx.fillStyle = c.ink;
    ctx.fillText(`${b.name}, ${r.deg}° off the wind`, tx + 22, y);
    ctx.fillStyle = c.muted;
    ctx.fillText(`${speedText(r.speed)} through the water`, tx + 22, y + 20);
    ctx.fillText(`${speedText(r.vmg)} towards the mark`, tx + 22, y + 40);
    ctx.fillStyle = finished ? c.ink : c.muted;
    ctx.fillText(finished ? `there in ${clock(r.time)}` : `due in ${clock(r.time)}`, tx + 22, y + 60);
    y += 92;
  }
}

// How long to run the animation for: until the slowest boat that can finish
// has finished.
export function raceLength(boats) {
  const times = boats.map((b) => b.race.time).filter(Number.isFinite);
  return times.length ? Math.max(...times) : 0;
}
