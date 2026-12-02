// Canvas drawings: the pitch as the catcher sees it, from the side and from
// above, each with the same throw without spin beside it.

import { BASEBALL } from './ball.js';
import { FIELD } from './flight.js';
import { lengthText } from './story.js';
import { SWING, curveAt } from './late.js';

export const EYE = { back: 1.2, height: 0.85 }; // the catcher's eye, behind the front of the plate

export function linear(d0, d1, r0, r1) {
  return (x) => r0 + ((x - d0) * (r1 - r0)) / (d1 - d0);
}

// Position of a flight at time t, between the stored steps.
export function positionAt(flight, t) {
  const s = flight.samples;
  if (t <= 0) return s[0].p;
  if (t >= s.at(-1).t) return s.at(-1).p;
  let lo = 0;
  let hi = s.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (s[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - s[lo].t) / (s[hi].t - s[lo].t);
  return s[lo].p.map((x, i) => x + (s[hi].p[i] - x) * f);
}

const until = (flight, t) => flight.samples.filter((s) => s.t <= t).map((s) => s.p);

function path(ctx, points, project) {
  ctx.beginPath();
  points.forEach((p, i) => {
    const [x, y] = project(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

// Perspective from the catcher's eye, looking back at the pitcher.
// `keep` lists points that must stay inside the picture; the view widens
// (a shorter focal length) until they do.
export function catcherProjection(w, h, field = FIELD, keep = []) {
  const eyeX = field.plateDistance + EYE.back;
  const cx = w / 2;
  const cy = h * 0.42;
  const margin = 16;
  let f = 0.6 * w;
  for (const p of keep) {
    const d = Math.max(0.2, eyeX - p[0]);
    if (p[1] !== 0) f = Math.min(f, ((cx - margin) * d) / Math.abs(p[1]));
    if (p[2] > EYE.height) f = Math.min(f, ((cy - margin) * d) / (p[2] - EYE.height));
    if (p[2] < EYE.height) f = Math.min(f, ((h - cy - margin) * d) / (EYE.height - p[2]));
  }
  return (p) => {
    const d = Math.max(0.2, eyeX - p[0]);
    return [cx + (f * p[1]) / d, cy - (f * (p[2] - EYE.height)) / d, f / d];
  };
}

export function drawCatcher(ctx, w, h, result, t, settings, colours) {
  ctx.clearRect(0, 0, w, h);
  const project = catcherProjection(w, h, FIELD, [...result.real.samples, ...result.ghost.samples].map((s) => s.p));
  const D = FIELD.plateDistance;
  // The ground at the plate and far away, and the plate itself.
  const horizon = project([-1e4, 0, 0])[1];
  ctx.fillStyle = colours.band;
  ctx.fillRect(0, horizon, w, h - horizon);
  const plate = [[D, -0.216], [D, 0.216], [D + 0.216, 0.216], [D + 0.43, 0], [D + 0.216, -0.216]];
  ctx.fillStyle = colours.panel;
  ctx.strokeStyle = colours.rule;
  ctx.beginPath();
  plate.forEach(([x, y], i) => {
    const [px, py] = project([x, y, 0]);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The strike zone, standing over the front of the plate.
  const [zx0, zy0] = project([D, -FIELD.plateWidth / 2, FIELD.zoneTop]);
  const [zx1, zy1] = project([D, FIELD.plateWidth / 2, FIELD.zoneBottom]);
  ctx.strokeStyle = colours.muted;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  ctx.strokeRect(zx0, zy0, zx1 - zx0, zy1 - zy0);
  // The release point.
  const [rx, ry] = project([0, 0, FIELD.releaseHeight]);
  ctx.fillStyle = colours.muted;
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('release', rx - 8, ry - 6);

  ctx.lineWidth = 2;
  ctx.strokeStyle = colours.muted;
  ctx.setLineDash([5, 5]);
  path(ctx, until(result.ghost, t), project);
  ctx.setLineDash([]);
  ctx.strokeStyle = colours.accent;
  path(ctx, until(result.real, t), project);

  const ball = (p, filled) => {
    const [x, y, k] = project(p);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, k * BASEBALL.radius), 0, 2 * Math.PI);
    if (filled) {
      ctx.fillStyle = colours.ink;
      ctx.fill();
    } else {
      ctx.strokeStyle = colours.muted;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  };
  ball(positionAt(result.ghost, t), false);
  ball(positionAt(result.real, t), true);

  const done = t >= result.real.end.t;
  if (done && result.reached) {
    const [gx, gy] = project(result.ghost.end.p);
    const [bx, by] = project(result.real.end.p);
    ctx.strokeStyle = colours.ink;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);
    const gap = Math.hypot(result.up, result.right);
    if (gap >= 0.01) {
      ctx.fillStyle = colours.ink;
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`moved ${lengthText(gap)}`, (gx + bx) / 2, Math.max(gy, by) + 32);
    }
  }
  drawDial(ctx, w - 46, 46, 30, settings, colours);
}

// Which way the spin pushes the ball, and how much of it does.
function drawDial(ctx, x, y, r, settings, colours) {
  ctx.strokeStyle = colours.rule;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = colours.muted;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('spin pushes', x, y + r + 14);
  if (settings.rpm === 0 || settings.efficiency === 0) {
    ctx.fillText('nowhere', x, y + 4);
    return;
  }
  const a = (settings.clock * Math.PI) / 6;
  const len = r * (0.25 + 0.75 * settings.efficiency);
  const tx = x + len * Math.sin(a);
  const ty = y - len * Math.cos(a);
  ctx.strokeStyle = colours.accent;
  ctx.fillStyle = colours.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tx, ty, 4, 0, 2 * Math.PI);
  ctx.fill();
}

export const SIDE_PAD = { l: 40, r: 16, t: 14, b: 26 };

// Height or sideways offset against distance from the release, with the
// short axis stretched so a few tens of centimetres show.
export function profileRange(result, axis, lo, hi, pad) {
  for (const s of [...result.real.samples, ...result.ghost.samples]) {
    lo = Math.min(lo, s.p[axis] - pad);
    hi = Math.max(hi, s.p[axis] + pad);
  }
  return [lo, hi];
}

function drawProfile(ctx, w, h, result, t, colours, { axis, lo: lo0, hi: hi0, label, zone }) {
  ctx.clearRect(0, 0, w, h);
  const [lo, hi1] = profileRange(result, axis, lo0, hi0, 0.1);
  // Keep the launch line in view on the height chart too.
  const hi = axis === 2 ? Math.max(hi1, result.lineHeight + 0.1) : hi1;
  const D = FIELD.plateDistance;
  const X = linear(0, D, SIDE_PAD.l, w - SIDE_PAD.r);
  const Y = linear(lo, hi, h - SIDE_PAD.b, SIDE_PAD.t);
  const project = (p) => [X(p[0]), Y(p[axis])];
  const stretch = ((h - SIDE_PAD.t - SIDE_PAD.b) / (hi - lo)) / ((w - SIDE_PAD.l - SIDE_PAD.r) / D);
  ctx.strokeStyle = colours.rule;
  ctx.lineWidth = 1;
  ctx.fillStyle = colours.muted;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  for (let x = 0; x <= D; x += 2) {
    ctx.beginPath();
    ctx.moveTo(X(x), h - SIDE_PAD.b);
    ctx.lineTo(X(x), h - SIDE_PAD.b + 4);
    ctx.stroke();
    ctx.fillText(`${x} m`, X(x), h - 8);
  }
  ctx.textAlign = 'right';
  const tick = hi - lo > 1.5 ? 0.5 : 0.2;
  for (let v = Math.ceil(lo / tick) * tick; v <= hi + 1e-9; v += tick) {
    ctx.beginPath();
    ctx.moveTo(SIDE_PAD.l - 4, Y(v));
    ctx.lineTo(w - SIDE_PAD.r, Y(v));
    ctx.stroke();
    ctx.fillText(v.toFixed(2), SIDE_PAD.l - 6, Y(v) + 4);
  }
  ctx.textAlign = 'left';
  ctx.fillText(`${label}, stretched ${Math.round(stretch)}× against distance`, SIDE_PAD.l + 6, SIDE_PAD.t + 10);
  // The zone at the plate.
  ctx.strokeStyle = colours.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(X(D), Y(zone[0]));
  ctx.lineTo(X(D), Y(zone[1]));
  ctx.stroke();
  // The line the ball was thrown along.
  if (axis === 2) {
    ctx.strokeStyle = colours.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([1, 4]);
    path(ctx, [[0, 0, FIELD.releaseHeight], [D, 0, result.lineHeight]], project);
  }
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = colours.muted;
  path(ctx, until(result.ghost, t), project);
  ctx.setLineDash([]);
  ctx.strokeStyle = colours.accent;
  path(ctx, until(result.real, t), project);
  const [bx, by] = project(positionAt(result.real, t));
  ctx.fillStyle = colours.ink;
  ctx.beginPath();
  ctx.arc(bx, by, 4, 0, 2 * Math.PI);
  ctx.fill();
}

export function drawSide(ctx, w, h, result, t, colours) {
  drawProfile(ctx, w, h, result, t, colours, {
    axis: 2, lo: 0, hi: 2.25, label: 'height (m)', zone: [FIELD.zoneBottom, FIELD.zoneTop],
  });
}

export function drawTop(ctx, w, h, result, t, colours) {
  drawProfile(ctx, w, h, result, t, colours, {
    axis: 1, lo: -0.6, hi: 0.6, label: "towards the catcher's right (m)", zone: [-FIELD.plateWidth / 2, FIELD.plateWidth / 2],
  });
}

export const GAP_PAD = { l: 48, r: 16, t: 16, b: 30 };

// The gap between the two balls against time since the release, with the
// last swing-length of the flight shaded.
export function drawGap(ctx, w, h, late, t, colours, reached = true) {
  ctx.clearRect(0, 0, w, h);
  const curve = late.curve;
  const T = curve.at(-1).t;
  const top = Math.max(0.05, late.total * 1.15) * 100;
  const X = linear(0, T, GAP_PAD.l, w - GAP_PAD.r);
  const Y = linear(0, top, h - GAP_PAD.b, GAP_PAD.t);
  // A pitch that lands short leaves nothing to swing at.
  if (reached) {
    ctx.fillStyle = colours.band;
    ctx.fillRect(X(late.start), GAP_PAD.t, X(T) - X(late.start), h - GAP_PAD.t - GAP_PAD.b);
  }
  ctx.font = '11px sans-serif';
  ctx.strokeStyle = colours.rule;
  ctx.fillStyle = colours.muted;
  ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  for (let s = 0; s <= T + 1e-9; s += 0.05) {
    ctx.beginPath();
    ctx.moveTo(X(s), h - GAP_PAD.b);
    ctx.lineTo(X(s), h - GAP_PAD.b + 4);
    ctx.stroke();
    ctx.fillText(`${s.toFixed(2)} s`, X(s), h - 10);
  }
  const step = top > 60 ? 20 : top > 24 ? 10 : 5;
  ctx.textAlign = 'right';
  for (let cm = 0; cm <= top; cm += step) {
    ctx.beginPath();
    ctx.moveTo(GAP_PAD.l - 4, Y(cm));
    ctx.lineTo(w - GAP_PAD.r, Y(cm));
    ctx.stroke();
    ctx.fillText(`${cm} cm`, GAP_PAD.l - 6, Y(cm) + 4);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = colours.ink;
  if (reached) ctx.fillText(`last ${SWING} s: the swing`, (X(late.start) + X(T)) / 2, GAP_PAD.t + 12);
  else ctx.fillText('the ball lands short of the plate', (GAP_PAD.l + w - GAP_PAD.r) / 2, GAP_PAD.t + 12);

  ctx.strokeStyle = colours.accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  curve.filter((c) => c.t <= t).forEach((c, i) => {
    if (i === 0) ctx.moveTo(X(c.t), Y(c.gap * 100));
    else ctx.lineTo(X(c.t), Y(c.gap * 100));
  });
  ctx.stroke();
  const now = Math.min(t, T);
  ctx.fillStyle = colours.ink;
  ctx.beginPath();
  ctx.arc(X(now), Y(curveAt(curve, now, 'gap') * 100), 4, 0, 2 * Math.PI);
  ctx.fill();
  if (late.total < 0.01) {
    ctx.textAlign = 'center';
    ctx.fillText('the two balls fly together: the spin opens no gap', (GAP_PAD.l + w - GAP_PAD.r) / 2, h / 2);
  } else if (reached && t >= late.start) {
    ctx.textAlign = 'right';
    ctx.fillText(lengthText(late.before), X(late.start) - 6, Y(late.before * 100) - 6);
  }
}
