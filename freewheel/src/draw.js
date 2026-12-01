// Canvas drawings: the bike seen from behind, its track seen from above, the
// lean and steer against time, and the eigenvalues against speed.

import { eigenvalues, stableRange } from './bike.js';

const DEG = 180 / Math.PI;

// Real and imaginary parts of the four eigenvalues at n + 1 speeds from 0 to
// vMax. Each entry lists the four roots sorted by real part.
export function eigenCurves(bike, vMax, n) {
  return Array.from({ length: n + 1 }, (_, k) => {
    const v = (vMax * k) / n;
    return { v, roots: eigenvalues(bike, v) };
  });
}

export function linear(d0, d1, r0, r1) {
  return (x) => r0 + ((x - d0) * (r1 - r0)) / (d1 - d0);
}

// The bike and rider from behind: the rear wheel, frame and rider lean by
// phi about the contact point; a turned front wheel shows as an ellipse.
export function drawRear(ctx, w, h, state, colours) {
  ctx.clearRect(0, 0, w, h);
  const ground = h - 28;
  // Pixels per metre, small enough that the 1.8 m bike and rider still fit
  // across the canvas when leaning 45 degrees.
  const px = (h - 60) / 2.3;
  ctx.strokeStyle = colours.rule;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, ground);
  ctx.lineTo(w, ground);
  ctx.stroke();

  ctx.save();
  ctx.translate(w / 2, ground);
  ctx.rotate(state.phi);
  const r = 0.35 * px;
  // Front wheel, turned by delta, seen through the frame.
  ctx.strokeStyle = colours.muted;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -r, Math.max(1.5, r * Math.abs(Math.sin(state.delta))), r, 0, 0, 2 * Math.PI);
  ctx.stroke();
  // Rear wheel edge-on.
  ctx.fillStyle = colours.ink;
  ctx.fillRect(-5, -2 * r, 10, 2 * r);
  // Frame up to the saddle and the handlebars.
  ctx.strokeStyle = colours.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(0, -0.95 * px);
  ctx.stroke();
  ctx.fillStyle = colours.accent;
  ctx.fillRect(-0.09 * px, -0.99 * px, 0.18 * px, 0.05 * px);
  // The rider, sitting rigidly with hands off the handlebars.
  ctx.strokeStyle = colours.muted;
  ctx.lineWidth = 0.13 * px;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -1.03 * px);
  ctx.lineTo(0, -1.55 * px);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = colours.muted;
  ctx.beginPath();
  ctx.arc(0, -1.72 * px, 0.1 * px, 0, 2 * Math.PI);
  ctx.fill();
  const bar = 0.3 * px * Math.cos(state.delta);
  const lift = 0.3 * px * Math.sin(state.delta) * Math.sin(Math.PI / 10);
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-bar, -1.08 * px + lift);
  ctx.lineTo(bar, -1.08 * px - lift);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = colours.muted;
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`lean ${(state.phi * DEG).toFixed(1)}°`, 12, 22);
  ctx.fillText(`steer ${(state.delta * DEG).toFixed(1)}°`, 12, 42);
  if (state.fallen) {
    ctx.fillStyle = colours.accent;
    ctx.textAlign = 'right';
    ctx.fillText('fallen', w - 12, 22);
  }
}

// The track from above, x forward to the right and the rider's right
// downward, following the bike over the last `span` metres.
export function drawTop(ctx, w, h, states, bike, colours, span = 24) {
  ctx.clearRect(0, 0, w, h);
  const s = states.at(-1);
  const px = w / span;
  const ox = w * 0.75 - s.x * px;
  const oy = h / 2 - s.y * px;
  const X = (x) => ox + x * px;
  const Y = (y) => oy + y * px;

  ctx.strokeStyle = colours.rule;
  ctx.lineWidth = 1;
  for (let gx = Math.floor((s.x - span) / 2) * 2; gx <= s.x + span; gx += 2) {
    ctx.beginPath();
    ctx.moveTo(X(gx), 0);
    ctx.lineTo(X(gx), h);
    ctx.stroke();
  }

  ctx.strokeStyle = colours.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  for (const p of states) {
    if (p.x < s.x - span) continue;
    if (!started) ctx.moveTo(X(p.x), Y(p.y));
    else ctx.lineTo(X(p.x), Y(p.y));
    started = true;
  }
  ctx.stroke();

  // Rear wheel, frame and front wheel at the true steer angle.
  const len = bike.wheelbase * px;
  const wheel = 0.7 * px;
  ctx.save();
  ctx.translate(X(s.x), Y(s.y));
  ctx.rotate(s.psi);
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-wheel / 2, 0);
  ctx.lineTo(wheel / 2, 0);
  ctx.stroke();
  ctx.strokeStyle = colours.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(len, 0);
  ctx.stroke();
  ctx.translate(len, 0);
  ctx.rotate(s.delta * Math.cos(bike.steerTilt));
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-wheel / 2, 0);
  ctx.lineTo(wheel / 2, 0);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = colours.muted;
  ctx.font = '14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${s.x.toFixed(0)} m along, ${Math.abs(s.y).toFixed(2)} m to the ${s.y >= 0 ? 'right' : 'left'}`, 10, h - 10);
}

// Lean and steer in degrees over the last `window` seconds.
export function drawTraces(ctx, w, h, states, colours, window = 8) {
  ctx.clearRect(0, 0, w, h);
  const pad = { l: 44, r: 12, t: 12, b: 26 };
  const t1 = Math.max(window, states.at(-1).t);
  const t0 = t1 - window;
  const shown = states.filter((s) => s.t >= t0);
  const peak = Math.max(5, ...shown.map((s) => Math.max(Math.abs(s.phi), Math.abs(s.delta)) * DEG));
  const lim = Math.min(60, Math.ceil(peak / 5) * 5);
  const X = linear(t0, t1, pad.l, w - pad.r);
  const Y = linear(-lim, lim, h - pad.b, pad.t);

  ctx.strokeStyle = colours.rule;
  ctx.fillStyle = colours.muted;
  ctx.font = '13px Georgia, serif';
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  for (const d of [-lim, 0, lim]) {
    ctx.beginPath();
    ctx.moveTo(pad.l, Y(d));
    ctx.lineTo(w - pad.r, Y(d));
    ctx.stroke();
    ctx.fillText(`${d}°`, pad.l - 6, Y(d) + 4);
  }
  ctx.textAlign = 'center';
  for (let t = Math.ceil(t0); t <= t1; t += 1) ctx.fillText(`${t} s`, X(t), h - 8);

  const line = (key, colour, dash) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.2;
    ctx.setLineDash(dash);
    ctx.beginPath();
    shown.forEach((s, i) => {
      const y = Y(Math.max(-lim, Math.min(lim, s[key] * DEG)));
      if (i === 0) ctx.moveTo(X(s.t), y);
      else ctx.lineTo(X(s.t), y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  };
  line('phi', colours.accent, []);
  line('delta', colours.ink, [6, 4]);
}

// Real parts (coloured dots) and positive imaginary parts (grey dots) of the eigenvalues
// against speed, with the self-stable band shaded and the chosen speed marked.
export const EIGEN_PAD = { l: 46, r: 14, t: 14, b: 34 };

export function drawEigen(ctx, w, h, curves, bike, v, colours) {
  ctx.clearRect(0, 0, w, h);
  const pad = EIGEN_PAD;
  const vMax = curves.at(-1).v;
  const X = linear(0, vMax, pad.l, w - pad.r);
  const Y = linear(-10, 10, h - pad.b, pad.t);
  const range = stableRange(bike);

  if (range && range.weave < vMax) {
    const top = Math.min(range.capsize ?? vMax, vMax);
    ctx.fillStyle = colours.band;
    ctx.fillRect(X(range.weave), pad.t, X(top) - X(range.weave), h - pad.b - pad.t);
  }
  ctx.strokeStyle = colours.rule;
  ctx.fillStyle = colours.muted;
  ctx.lineWidth = 1;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'right';
  for (let y = -10; y <= 10; y += 5) {
    ctx.beginPath();
    ctx.moveTo(pad.l, Y(y));
    ctx.lineTo(w - pad.r, Y(y));
    ctx.stroke();
    ctx.fillText(String(y), pad.l - 6, Y(y) + 4);
  }
  ctx.textAlign = 'center';
  for (let s = 0; s <= vMax; s += 1) ctx.fillText(String(s), X(s), h - 16);
  ctx.fillText('speed (m/s)', X(vMax / 2), h - 2);
  ctx.strokeStyle = colours.ink;
  ctx.beginPath();
  ctx.moveTo(pad.l, Y(0));
  ctx.lineTo(w - pad.r, Y(0));
  ctx.stroke();

  // Dots rather than lines: roots swap places where pairs merge. Values off
  // the chart are left out rather than piled up along its edge.
  const inside = (y) => y >= -10 && y <= 10;
  for (const { v: s, roots } of curves) {
    for (const r of roots) {
      ctx.fillStyle = colours.accent;
      if (inside(r.re)) ctx.fillRect(X(s) - 1.2, Y(r.re) - 1.2, 2.4, 2.4);
      if (r.im > 0 && inside(r.im)) {
        ctx.fillStyle = colours.muted;
        ctx.fillRect(X(s) - 0.8, Y(r.im) - 0.8, 1.6, 1.6);
      }
    }
  }

  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(X(v), pad.t);
  ctx.lineTo(X(v), h - pad.b);
  ctx.stroke();
}
