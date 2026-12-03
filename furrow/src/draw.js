import { KELVIN_DEG, metres } from './story.js';
import { wavePoints } from './construction.js';

// '#rrggbb' to [r, g, b].
export function hex(colour) {
  const m = /^#?([0-9a-f]{6})$/i.exec(colour.trim());
  if (!m) return [128, 128, 128];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// The height that `share` of the filled cells stay below (NaN cells are unfilled).
// The waves right under the hull pile up far taller than the rest, so the
// colours are scaled to this rather than to the tallest crest.
export function heightScale(grid, share = 0.98) {
  const a = [];
  for (let i = 0; i < grid.length; i += 1) if (!Number.isNaN(grid[i])) a.push(Math.abs(grid[i]));
  if (a.length === 0) return 0;
  a.sort((p, q) => p - q);
  return a[Math.min(a.length - 1, Math.floor(share * a.length))];
}

// RGBA pixels for a grid of heights: troughs in the deep colour, crests in the
// crest colour, still water half way. Heights are scaled by `scale` and eased
// with a power below one so low swell far out still shows. Unfilled cells are
// still water.
export function shade(grid, scale, deep, crest) {
  const a = hex(deep);
  const b = hex(crest);
  const out = new Uint8ClampedArray(grid.length * 4);
  for (let i = 0; i < grid.length; i += 1) {
    const h = Number.isNaN(grid[i]) || scale <= 0 ? 0 : grid[i] / scale;
    const v = Math.sign(h) * Math.min(1, Math.abs(h)) ** 0.6;
    const f = 0.5 + 0.5 * v;
    out[i * 4] = a[0] + (b[0] - a[0]) * f;
    out[i * 4 + 1] = a[1] + (b[1] - a[1]) * f;
    out[i * 4 + 2] = a[2] + (b[2] - a[2]) * f;
    out[i * 4 + 3] = 255;
  }
  return out;
}

// Where the boat is on the overlay, and how many pixels a metre takes. The
// boat sails leftwards along the middle; its bow is at the left edge and the
// wake runs to the right, the same way as the columns of the height grid.
export function frame(W, H, view) {
  return { x0: 0, y0: H / 2, px: W / view.length };
}

function ray(ctx, f, W, deg, side) {
  const a = (deg * Math.PI) / 180;
  const len = W / Math.cos(a);
  ctx.beginPath();
  ctx.moveTo(f.x0, f.y0);
  ctx.lineTo(f.x0 + len * Math.cos(a), f.y0 + side * len * Math.sin(a));
  ctx.stroke();
}

// The lines over the water: the edge of the Kelvin wedge (dashed), the
// brightest arms (solid), the boat and a scale bar one transverse wavelength long.
export function drawOverlay(ctx, W, H, view, info, c) {
  const f = frame(W, H, view);
  ctx.clearRect(0, 0, W, H);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = c.ink;
  ctx.setLineDash([6, 6]);
  ray(ctx, f, W, KELVIN_DEG, 1);
  ray(ctx, f, W, KELVIN_DEG, -1);
  ctx.setLineDash([]);
  if (info.brightest != null) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = c.accent;
    ray(ctx, f, W, info.brightest, 1);
    ray(ctx, f, W, info.brightest, -1);
  }

  // The hull, drawn to scale but never smaller than a few pixels.
  const hull = Math.max(10, info.length * f.px);
  ctx.fillStyle = c.ink;
  ctx.beginPath();
  ctx.moveTo(f.x0 + 1, f.y0);
  ctx.lineTo(f.x0 + hull * 0.25, f.y0 - hull * 0.16);
  ctx.lineTo(f.x0 + hull, f.y0 - hull * 0.12);
  ctx.lineTo(f.x0 + hull, f.y0 + hull * 0.12);
  ctx.lineTo(f.x0 + hull * 0.25, f.y0 + hull * 0.16);
  ctx.closePath();
  ctx.fill();

  // Scale bar: one transverse wavelength.
  const bar = info.lambda * f.px;
  const y = H - 16;
  const x = W - 12 - bar;
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.lineTo(x, y);
  ctx.lineTo(x + bar, y);
  ctx.lineTo(x + bar, y - 4);
  ctx.stroke();
  ctx.fillStyle = c.ink;
  ctx.font = '13px Georgia, serif';
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'right';
  ctx.fillText(`${metres(info.lambda)}, crest to crest`, x + bar, y - 5);
  ctx.textAlign = 'start';
}

// How hard the water moves along each ray off the track, far behind the boat.
export function drawProfile(ctx, W, H, profile, c) {
  ctx.clearRect(0, 0, W, H);
  const pad = { l: 44, r: 14, t: 12, b: 34 };
  const x = (deg) => pad.l + ((deg - 0) / 30) * (W - pad.l - pad.r);
  const top = Math.max(...profile.energy) || 1;
  const y = (e) => H - pad.b - (e / top) * (H - pad.t - pad.b);

  ctx.strokeStyle = c.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, H - pad.b);
  ctx.lineTo(W - pad.r, H - pad.b);
  ctx.stroke();

  ctx.fillStyle = c.muted;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let d = 0; d <= 30; d += 5) ctx.fillText(`${d}°`, x(d), H - pad.b + 4);
  ctx.fillText('angle off the track', (pad.l + W - pad.r) / 2, H - 16);

  ctx.strokeStyle = c.ink;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x(KELVIN_DEG), pad.t);
  ctx.lineTo(x(KELVIN_DEG), H - pad.b);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  profile.angles.forEach((d, i) => {
    if (i === 0) ctx.moveTo(x(d), y(profile.energy[i]));
    else ctx.lineTo(x(d), y(profile.energy[i]));
  });
  ctx.stroke();

  ctx.fillStyle = c.accent;
  const b = profile.angles.indexOf(profile.brightest);
  ctx.beginPath();
  ctx.arc(x(profile.brightest), y(profile.energy[b]), 4, 0, 2 * Math.PI);
  ctx.fill();
}

// The circle construction for points the boat passed at distances d/4, d/2,
// 3d/4 and d behind it, with the wave sent from the farthest one at angle theta
// worked out in full: its crest on the circle through the boat, its energy half
// way along, and the line from the boat through the energy point.
export function drawConstruction(ctx, W, H, theta, c) {
  ctx.clearRect(0, 0, W, H);
  const x0 = 60;
  const y0 = H / 2;
  // Pixels from the boat to the farthest point; the crest circle, d/2 across each
  // way from its centre, leaves room above it for the crest's bar and label.
  const d = Math.min(W - 2 * x0, 2 * (H / 2 - 34)) * 0.95;
  const X = (x) => x0 + x * d;
  const Y = (y) => y0 - y * d; // y measured upwards on screen
  const kelvin = (KELVIN_DEG * Math.PI) / 180;

  ctx.lineWidth = 1;
  ctx.strokeStyle = c.rule;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(W, y0);
  ctx.stroke();

  ctx.strokeStyle = c.ink;
  ctx.setLineDash([6, 6]);
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(W, y0 - side * (W - x0) * Math.tan(kelvin));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.strokeStyle = c.muted;
  ctx.fillStyle = c.muted;
  for (const f of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    ctx.arc(X(0.75 * f), y0, 0.25 * f * d, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(X(f), y0, 3, 0, 2 * Math.PI);
    ctx.fill();
  }

  // The crest circle of the farthest point, through the boat.
  ctx.setLineDash([2, 4]);
  ctx.beginPath();
  ctx.arc(X(0.5), y0, 0.5 * d, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);

  const { crest, energy } = wavePoints(1, theta);

  // The crest itself: a short line square to the direction the wave runs.
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(X(1), Y(0));
  ctx.lineTo(X(crest[0]), Y(crest[1]));
  ctx.stroke();
  const half = 0.06;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(X(crest[0] - half * Math.sin(theta)), Y(crest[1] - half * Math.cos(theta)));
  ctx.lineTo(X(crest[0] + half * Math.sin(theta)), Y(crest[1] + half * Math.cos(theta)));
  ctx.stroke();

  // The line from the boat through the energy point.
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1.5;
  const seen = Math.atan2(energy[1], energy[0]);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(W, y0 - (W - x0) * Math.tan(seen));
  ctx.stroke();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(X(energy[0]), Y(energy[1]), 5, 0, 2 * Math.PI);
  ctx.fill();

  // The boat.
  ctx.fillStyle = c.ink;
  ctx.beginPath();
  ctx.moveTo(x0 - 14, y0);
  ctx.lineTo(x0 - 4, y0 - 5);
  ctx.lineTo(x0 + 10, y0 - 4);
  ctx.lineTo(x0 + 10, y0 + 4);
  ctx.lineTo(x0 - 4, y0 + 5);
  ctx.closePath();
  ctx.fill();

  ctx.font = '13px Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillStyle = c.ink;
  ctx.fillText('boat', x0 - 16, y0 + 10);
  ctx.fillText('P', X(1) + 6, y0 + 6);
  // The crest's label sits a little beyond it, in the direction the wave runs.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const labelY = Y(crest[1] + 0.1 * Math.sin(theta)) - (theta < 0.2 ? 12 : 0);
  ctx.fillText('crest', X(crest[0] - 0.1 * Math.cos(theta)), Math.max(10, labelY));
  ctx.textAlign = 'start';
  ctx.textBaseline = 'top';
  ctx.fillStyle = c.accent;
  ctx.fillText('energy', X(energy[0]) + 8, Y(energy[1]) + 4);
  return { seen, crest, energy };
}

// The angle of the brightest arms against the Froude number: the points worked
// out so far, the Kelvin angle, the a/Fr curve fitted to the fast end, and the
// boat now on screen.
export function drawArms(ctx, W, H, points, fit, current, c) {
  ctx.clearRect(0, 0, W, H);
  const pad = { l: 44, r: 14, t: 12, b: 34 };
  const x = (fr) => pad.l + ((fr - 0.5) / 2.5) * (W - pad.l - pad.r);
  const y = (deg) => H - pad.b - (deg / 21) * (H - pad.t - pad.b);

  ctx.strokeStyle = c.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  ctx.lineTo(pad.l, H - pad.b);
  ctx.lineTo(W - pad.r, H - pad.b);
  ctx.stroke();

  ctx.fillStyle = c.muted;
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let fr = 0.5; fr <= 3.001; fr += 0.5) ctx.fillText(fr.toFixed(1), x(fr), H - pad.b + 4);
  ctx.fillText('Froude number', (pad.l + W - pad.r) / 2, H - 16);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let d = 0; d <= 20; d += 5) ctx.fillText(`${d}°`, pad.l - 6, y(d));

  ctx.strokeStyle = c.ink;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(pad.l, y(KELVIN_DEG));
  ctx.lineTo(W - pad.r, y(KELVIN_DEG));
  ctx.stroke();

  if (Number.isFinite(fit)) {
    // Drawn only where a / Fr is inside the wedge.
    const start = Math.max(0.5, fit / KELVIN_DEG);
    ctx.strokeStyle = c.muted;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(x(start), y(fit / start));
    for (let fr = start; fr <= 3.001; fr += 0.02) ctx.lineTo(x(fr), y(fit / fr));
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.strokeStyle = c.accent;
  ctx.fillStyle = c.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((p, i) => (i === 0 ? ctx.moveTo(x(p.froude), y(p.angle)) : ctx.lineTo(x(p.froude), y(p.angle))));
  ctx.stroke();
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(x(p.froude), y(p.angle), 2.5, 0, 2 * Math.PI);
    ctx.fill();
  }

  if (current) {
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x(current.froude), pad.t);
    ctx.lineTo(x(current.froude), H - pad.b);
    ctx.stroke();
    ctx.fillStyle = c.ink;
    ctx.beginPath();
    ctx.arc(x(current.froude), y(current.angle), 5, 0, 2 * Math.PI);
    ctx.fill();
  }
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}
