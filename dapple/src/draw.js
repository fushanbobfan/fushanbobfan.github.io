// Drawing: the gap in the leaves, the spot on the ground and the Sun as
// seen through the gap.

import { moonOffset, MOON_TO_SUN } from './optics.js';
import { formatLength } from './readout.js';

export function hexToRgb(hex) {
  const h = hex.trim().replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  return Number.isNaN(n) ? [0, 0, 0] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Colour of ground lit to `share` of open sunlight: shade at 0, sunlit
// ground at 1, with a gentle curve so faint light still shows.
export function groundColour(share, shade, sun) {
  const t = Math.min(1, Math.max(0, share)) ** 0.75;
  return [0, 1, 2].map((k) => Math.round(shade[k] + (sun[k] - shade[k]) * t));
}

// Grid cell under a canvas point, or null.
export function cellAt(canvas, clientX, clientY, n) {
  const box = canvas.getBoundingClientRect();
  const x = ((clientX - box.left) / box.width) * n;
  const y = ((clientY - box.top) / box.height) * n;
  if (x < 0 || y < 0 || x >= n || y >= n) return null;
  return [Math.floor(x), Math.floor(y)];
}

export function drawGap(ctx, mask, n, colours, { grid = true } = {}) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = colours.leaf;
  ctx.fillRect(0, 0, w, h);
  const c = w / n;
  ctx.fillStyle = colours.sky;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) if (mask[j * n + i]) ctx.fillRect(i * c, j * c, Math.ceil(c), Math.ceil(c));
  }
  if (!grid) return;
  ctx.strokeStyle = colours.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k <= n; k += 5) {
    ctx.moveTo(k * c, 0); ctx.lineTo(k * c, h);
    ctx.moveTo(0, k * c); ctx.lineTo(w, k * c);
  }
  ctx.stroke();
}

// A tidy length for a scale bar about a quarter of `span`.
export function niceLength(span) {
  const target = span / 4;
  const p = 10 ** Math.floor(Math.log10(target));
  for (const f of [5, 2, 1]) if (f * p <= target) return f * p;
  return p;
}

// Light on the ground canvas: sample the spot grid at every canvas pixel of
// `box` (the whole canvas unless given).
export function paintSpot(ctx, result, colours, scaleTo = 1, box = null) {
  const { x: bx, y: by, w, h } = box || { x: 0, y: 0, w: ctx.canvas.width, h: ctx.canvas.height };
  const { light, m } = result;
  const shade = hexToRgb(colours.shade), sun = hexToRgb(colours.sun);
  const img = ctx.createImageData(w, h);
  const data = img.data;
  for (let y = 0; y < h; y++) {
    const gy = Math.min(m - 1, Math.max(0, ((y + 0.5) / h) * m - 0.5));
    const j0 = Math.floor(gy), j1 = Math.min(m - 1, j0 + 1), fy = gy - j0;
    for (let x = 0; x < w; x++) {
      const gx = Math.min(m - 1, Math.max(0, ((x + 0.5) / w) * m - 0.5));
      const i0 = Math.floor(gx), i1 = Math.min(m - 1, i0 + 1), fx = gx - i0;
      const v = (light[j0 * m + i0] * (1 - fx) + light[j0 * m + i1] * fx) * (1 - fy)
        + (light[j1 * m + i0] * (1 - fx) + light[j1 * m + i1] * fx) * fy;
      const [r, g, b] = groundColour(v / scaleTo, shade, sun);
      const k = (y * w + x) * 4;
      data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, bx, by);
}

// The gap's outline at its true size, dashed, so the spot can be compared
// with the hole that made it.
export function drawGapOutline(ctx, mask, n, gapWidth, half, colour, box = null) {
  const { x: bx, y: by, w } = box || { x: 0, y: 0, w: ctx.canvas.width };
  const s = w / (2 * half);
  const c = gapWidth / n;
  const X = (i) => bx + (-gapWidth / 2 + i * c + half) * s;
  const Y = (j) => by + (half - gapWidth / 2 + j * c) * s;
  const open = (i, j) => i >= 0 && j >= 0 && i < n && j < n && mask[j * n + i];
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      if (!open(i, j)) continue;
      if (!open(i, j - 1)) { ctx.moveTo(X(i), Y(j)); ctx.lineTo(X(i + 1), Y(j)); }
      if (!open(i, j + 1)) { ctx.moveTo(X(i), Y(j + 1)); ctx.lineTo(X(i + 1), Y(j + 1)); }
      if (!open(i - 1, j)) { ctx.moveTo(X(i), Y(j)); ctx.lineTo(X(i), Y(j + 1)); }
      if (!open(i + 1, j)) { ctx.moveTo(X(i + 1), Y(j)); ctx.lineTo(X(i + 1), Y(j + 1)); }
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawScaleBar(ctx, half, colours) {
  const { width: w, height: h } = ctx.canvas;
  const len = niceLength(2 * half);
  const px = (len / (2 * half)) * w;
  const x = 16, y = h - 18;
  ctx.save();
  ctx.fillStyle = colours.label;
  ctx.strokeStyle = colours.label;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 5); ctx.lineTo(x, y); ctx.lineTo(x + px, y); ctx.lineTo(x + px, y - 5);
  ctx.stroke();
  ctx.font = '13px Georgia, serif';
  ctx.fillText(formatLength(len), x, y - 9);
  ctx.restore();
  return len;
}

// The Sun as you would see it looking up through the gap, with the Moon's
// disc over it during an eclipse.
export function drawSky(ctx, eclipse, moonAngle, colours) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = colours.sky;
  ctx.fillRect(0, 0, w, h);
  const r = Math.min(w, h) * 0.3;
  const cx = w / 2, cy = h / 2;
  ctx.fillStyle = colours.sunDisc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.fill();
  const m = moonOffset(eclipse, moonAngle);
  if (m) {
    ctx.fillStyle = colours.moon;
    ctx.beginPath();
    ctx.arc(cx + m.x * r, cy - m.y * r, MOON_TO_SUN * r, 0, 2 * Math.PI);
    ctx.fill();
  }
}

// The same gap at each rung of the ladder, side by side, each panel on its
// own scale, with the rung nearest the chosen height outlined.
const PANEL_GAP = 10;

export function panelSize(width, count) {
  return Math.floor((width - PANEL_GAP * (count + 1)) / count);
}

// Which panel a point in canvas pixels falls in, or -1 between panels.
export function panelAt(x, width, count) {
  const size = panelSize(width, count);
  const k = Math.floor((x - PANEL_GAP) / (size + PANEL_GAP));
  if (k < 0 || k >= count) return -1;
  const left = PANEL_GAP + k * (size + PANEL_GAP);
  return x >= left && x < left + size ? k : -1;
}

export function drawLadder(ctx, rungs, { mask, n, gapWidth, colours, scaled, current }) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = colours.panel;
  ctx.fillRect(0, 0, w, h);
  const gap = PANEL_GAP;
  const size = panelSize(w, rungs.length);
  rungs.forEach((rung, k) => {
    const box = { x: gap + k * (size + gap), y: gap, w: size, h: size };
    let peak = 0;
    for (const v of rung.result.light) peak = Math.max(peak, v);
    paintSpot(ctx, rung.result, colours, scaled && peak > 0 ? peak : 1, box);
    drawGapOutline(ctx, mask, n, gapWidth, rung.result.half, colours.outline, box);
    if (k === current) {
      ctx.strokeStyle = colours.outline;
      ctx.lineWidth = 3;
      ctx.strokeRect(box.x - 2, box.y - 2, size + 4, size + 4);
    }
    ctx.fillStyle = colours.ink;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(formatLength(rung.height), box.x + size / 2, box.y + size + 20);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = colours.muted;
    ctx.fillText(rung.label, box.x + size / 2, box.y + size + 37);
    ctx.fillText(`view ${formatLength(2 * rung.result.half)} wide`, box.x + size / 2, box.y + size + 53);
  });
  ctx.textAlign = 'start';
  return size;
}
