// The packet in the hand and the sheet on the table.

import { R, wedge, wedgeAngle, layers, place, open } from './sheet.js';
import { fan } from './fan.js';

export const PACKET = { width: 480, height: 600, scale: 0.52, tip: { x: 240, y: 572 } };
export const SHEET = { size: 600, scale: 0.282 };

export const PAPERS = {
  red: { name: 'Red paper', paper: '#b3261e', table: '#f3e9d7', ink: '#4a4036', scrap: '#dda795', shade: 'rgba(0, 0, 0, 0.09)' },
  white: { name: 'White paper', paper: '#f7f6f1', table: '#27445c', ink: '#dfe8ef', scrap: '#61809a', shade: 'rgba(20, 50, 80, 0.09)' },
  gold: { name: 'Gold paper', paper: '#d9a72e', table: '#1f3a30', ink: '#dfeadf', scrap: '#6f7d3b', shade: 'rgba(70, 40, 0, 0.12)' },
};

// The wedge stands on its tip with the middle of it upright.
const lean = (arms) => Math.PI / 2 - wedgeAngle(arms) / 2;

export function toPacket({ x, y }, arms) {
  const [cos, sin] = [Math.cos(lean(arms)), Math.sin(lean(arms))];
  return { x: PACKET.tip.x + PACKET.scale * (x * cos - y * sin), y: PACKET.tip.y - PACKET.scale * (x * sin + y * cos) };
}

export function fromPacket({ x, y }, arms) {
  const [cos, sin] = [Math.cos(lean(arms)), Math.sin(lean(arms))];
  const [u, v] = [(x - PACKET.tip.x) / PACKET.scale, (PACKET.tip.y - y) / PACKET.scale];
  return { x: u * cos + v * sin, y: v * cos - u * sin };
}

// The first arm points straight up.
const toSheet = ({ x, y }) => ({ x: SHEET.size / 2 - y * SHEET.scale, y: SHEET.size / 2 - x * SHEET.scale });

function shape(ctx, loops) {
  ctx.beginPath();
  for (const loop of loops) {
    loop.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }
}

function stroke(ctx, points) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
}

function label(ctx, text, p, q, off) {
  ctx.save();
  ctx.translate((p.x + q.x) / 2, (p.y + q.y) / 2);
  let turn = Math.atan2(q.y - p.y, q.x - p.x);
  if (Math.abs(turn) > Math.PI / 2) turn += Math.PI;
  ctx.rotate(turn);
  ctx.fillText(text, 0, off);
  ctx.restore();
}

export function drawPacket(ctx, { arms, piece, scraps }, look, { showScraps, line, planned }) {
  const at = (p) => toPacket(p, arms);
  const { width, height } = PACKET;
  ctx.fillStyle = look.table;
  ctx.fillRect(0, 0, width, height);

  // Where the paper was before any cutting.
  ctx.strokeStyle = look.ink;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 5]);
  shape(ctx, [wedge(arms).loops[0].map(at)]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  if (showScraps) {
    ctx.fillStyle = look.scrap;
    for (const scrap of scraps) {
      shape(ctx, scrap.loops.map((loop) => loop.map(at)));
      ctx.fill('evenodd');
    }
  }
  const loops = piece.loops.map((loop) => loop.map(at));
  ctx.fillStyle = look.paper;
  shape(ctx, loops);
  ctx.fill('evenodd');
  ctx.strokeStyle = look.table;
  ctx.lineWidth = 1.5;
  for (const slit of piece.slits) stroke(ctx, slit.map(at));

  ctx.fillStyle = look.ink;
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'center';
  const corner = (turn) => at({ x: R * Math.cos(turn), y: R * Math.sin(turn) });
  const tip = at({ x: 0, y: 0 });
  label(ctx, 'fold', corner(wedgeAngle(arms)), tip, 20);
  label(ctx, 'fold', tip, corner(0), 20);
  ctx.fillText('rim', width / 2, at({ x: R * Math.cos(wedgeAngle(arms) / 2), y: R * Math.sin(wedgeAngle(arms) / 2) }).y - 12);
  ctx.fillText('tip', width / 2, height - 10);

  ctx.lineJoin = 'round';
  if (planned) {
    ctx.strokeStyle = look.ink;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    stroke(ctx, planned.map(at));
    ctx.setLineDash([]);
  }
  if (line?.length > 1) {
    ctx.strokeStyle = look.ink;
    ctx.lineWidth = 2.5;
    stroke(ctx, line.map(at));
  }
}

export function drawSheet(ctx, { arms, piece, scraps }, look, { showScraps, line, spot }) {
  const { size } = SHEET;
  ctx.fillStyle = look.table;
  ctx.fillRect(0, 0, size, size);
  if (showScraps) {
    ctx.fillStyle = look.scrap;
    for (const scrap of scraps) {
      shape(ctx, open(scrap, arms).map((loop) => loop.map(toSheet)));
      ctx.fill('evenodd');
    }
  }
  const loops = open(piece, arms).map((loop) => loop.map(toSheet));
  ctx.fillStyle = look.paper;
  shape(ctx, loops);
  ctx.fill('evenodd');

  // Mirror-image layers lie a shade darker, so the creases show.
  ctx.save();
  shape(ctx, loops);
  ctx.clip('evenodd');
  ctx.fillStyle = look.shade;
  const [tip, ...edge] = wedge(arms).loops[0];
  for (let k = 1; k < 2 * arms; k += 2) {
    shape(ctx, [[tip, ...edge].map((p) => toSheet(place(p, k, arms)))]);
    ctx.fill();
  }
  ctx.strokeStyle = look.table;
  ctx.lineWidth = 1;
  for (let k = 0; k < 2 * arms; k++) {
    for (const slit of piece.slits) stroke(ctx, slit.map((p) => toSheet(place(p, k, arms))));
  }
  ctx.restore();
  drawEchoes(ctx, arms, look, line, spot);
}

// Where a line or a point on the packet comes out on the sheet, layer by layer.
function drawEchoes(ctx, arms, look, line, spot) {
  for (let k = 0; k < layers(arms); k++) {
    const at = (p) => toSheet(place(p, k, arms));
    if (line?.length > 1) {
      ctx.lineJoin = 'round';
      for (const [color, width] of [[look.table, 3.5], [look.ink, 1.5]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        stroke(ctx, line.map(at));
      }
    }
    if (spot) drawDot(ctx, at(spot), look);
  }
}

function drawDot(ctx, { x, y }, look) {
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, 2 * Math.PI);
  ctx.fillStyle = look.ink;
  ctx.fill();
  ctx.strokeStyle = look.table;
  ctx.lineWidth = 2;
  ctx.stroke();
}

// The packet part of the way open. Each layer is the same outline, laid in its plane.
export function drawFan(ctx, { arms, piece }, look, share, spot) {
  const { size, scale } = SHEET;
  ctx.fillStyle = look.table;
  ctx.fillRect(0, 0, size, size);
  for (const { k, u, v, slant } of fan(arms, share)) {
    const at = (p) => ({ x: size / 2 + scale * (p.x * u.x + p.y * v.x), y: size / 2 - scale * (p.x * u.y + p.y * v.y) });
    shape(ctx, piece.loops.map((loop) => loop.map(at)));
    ctx.fillStyle = look.paper;
    ctx.fill('evenodd');
    // Close the hairline between neighbours on a fold.
    ctx.strokeStyle = look.paper;
    ctx.lineWidth = 0.6;
    ctx.stroke();
    if (k % 2) {
      ctx.fillStyle = look.shade;
      ctx.fill('evenodd');
    }
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.35 * slant).toFixed(3)})`;
    ctx.fill('evenodd');
    ctx.strokeStyle = look.table;
    ctx.lineWidth = 1;
    for (const slit of piece.slits) stroke(ctx, slit.map(at));
    if (spot) drawDot(ctx, at(spot), look);
  }
}
