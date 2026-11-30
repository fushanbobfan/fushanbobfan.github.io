// Drawing the upright film in its wire frame, coloured row by row from its
// thickness, with a thickness scale down the side.

import { lookUp } from './colour.js';

export const FRAME_PAD = { left: 64, right: 22, top: 24, bottom: 34 };

// The film's rectangle inside the canvas.
export function filmRect(width, height) {
  return {
    x: FRAME_PAD.left,
    y: FRAME_PAD.top,
    w: width - FRAME_PAD.left - FRAME_PAD.right,
    h: height - FRAME_PAD.top - FRAME_PAD.bottom,
  };
}

// Height fraction (0 top, 1 bottom) of a canvas point, or null outside the
// film.
export function heightAt(x, y, width, height) {
  const r = filmRect(width, height);
  if (x < r.x || x > r.x + r.w) return null;
  const s = (y - r.y) / r.h;
  return s >= 0 && s <= 1 ? s : null;
}

export function drawFrame(ctx, { table, column, probe, labels, palette }) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const r = filmRect(width, height);
  const rows = column.length;
  const rowH = r.h / rows;
  for (let i = 0; i < rows; i++) {
    const [cr, cg, cb] = lookUp(table, column[i]);
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.fillRect(r.x, r.y + i * rowH, r.w, rowH + 0.6);
  }

  // The wire frame and the liquid gathered along its foot.
  ctx.strokeStyle = palette.frame;
  ctx.lineWidth = 4;
  ctx.strokeRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
  ctx.fillStyle = palette.frame;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(r.x, r.y + r.h - 5, r.w, 5);
  ctx.globalAlpha = 1;

  // Thickness at a few heights, down the left side.
  ctx.fillStyle = palette.muted;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const { s, text } of labels) {
    const y = r.y + s * r.h;
    ctx.fillRect(r.x - 10, Math.round(y), 5, 1);
    ctx.fillText(text, r.x - 13, y);
  }

  if (probe != null) {
    const y = Math.round(r.y + probe * r.h) + 0.5;
    ctx.lineWidth = 3;
    ctx.strokeStyle = palette.paper;
    ctx.beginPath();
    ctx.moveTo(r.x, y);
    ctx.lineTo(r.x + r.w, y);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.ink;
    ctx.stroke();
  }
}
