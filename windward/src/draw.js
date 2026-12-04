import { DEG } from './sail.js';
import { forceText } from './story.js';

// Canvas directions: up is where the true wind comes from. A heading `beta`
// turns clockwise from up, so the boat is always on the tack with the wind
// over its left (port) side and its sail out to the right.
export function boatAxes(beta) {
  return {
    fwd: [Math.sin(beta), -Math.cos(beta)],
    right: [Math.cos(beta), Math.sin(beta)],
  };
}

const add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];
const comb = (a, sa, b, sb) => [a[0] * sa + b[0] * sb, a[1] * sa + b[1] * sb];

function arrow(ctx, from, to, colour, width = 2.5, head = 9) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const ux = dx / len;
  const uy = dy / len;
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.lineTo(to[0] - ux * head * 0.6, to[1] - uy * head * 0.6);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to[0], to[1]);
  ctx.lineTo(to[0] - ux * head - uy * head * 0.5, to[1] - uy * head + ux * head * 0.5);
  ctx.lineTo(to[0] - ux * head + uy * head * 0.5, to[1] - uy * head - ux * head * 0.5);
  ctx.closePath();
  ctx.fill();
}

// Text with a halo of the panel colour, so it stays readable over lines.
function label(ctx, text, at, colour, align = 'left', halo = null) {
  ctx.textAlign = align;
  if (halo) {
    ctx.strokeStyle = halo;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, at[0], at[1]);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, at[0], at[1]);
}

// A label beside the middle of the segment from `a` to `b`, on the side away
// from `inside`, aligned so it grows away from the segment.
export function besideMid(a, b, inside, gap = 14) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  if ((inside[0] - mid[0]) * n[0] + (inside[1] - mid[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const align = Math.abs(n[0]) < 0.3 ? 'center' : n[0] > 0 ? 'left' : 'right';
  return { at: [mid[0] + n[0] * gap, mid[1] + n[1] * gap], align };
}

// How far a line from `p` along the unit direction `d` can run before it
// leaves the box [x0, y0, x1, y1].
export function reach(p, d, box) {
  const [x0, y0, x1, y1] = box;
  let t = Infinity;
  if (d[0] > 1e-12) t = Math.min(t, (x1 - p[0]) / d[0]);
  if (d[0] < -1e-12) t = Math.min(t, (x0 - p[0]) / d[0]);
  if (d[1] > 1e-12) t = Math.min(t, (y1 - p[1]) / d[1]);
  if (d[1] < -1e-12) t = Math.min(t, (y0 - p[1]) / d[1]);
  return Math.max(0, t);
}

// The scale that fits the longest of `values` into `room` pixels.
export function fitScale(values, room) {
  const top = Math.max(...values.map(Math.abs));
  return top > 0 ? room / top : 0;
}

// The boat from above with the wind, the no-go zone, its sail and the forces
// on the sail; on the right, the triangle that makes the apparent wind.
// `scene` = { beta, W, noGo (degrees or null), state } with `state` from
// boatSpeed().
export function drawScene(ctx, w, h, scene, colours) {
  const { beta, W, noGo, state } = scene;
  const c = colours;
  ctx.clearRect(0, 0, w, h);
  ctx.font = '13px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.lineCap = 'round';

  // The true wind, as streaks blowing down the picture.
  ctx.strokeStyle = c.wind;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  const layout = sceneLayout(w, h);
  for (let y = 18; y + 22 < layout.seaBottom; y += 52) {
    for (let x = 22 + ((y / 52) % 2) * 30; x < layout.sea; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 22);
      ctx.lineTo(x - 4, y + 16);
      ctx.moveTo(x, y + 22);
      ctx.lineTo(x + 4, y + 16);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  label(ctx, `true wind ${W.toFixed(1)} m/s`, [14, 14], c.wind);

  const { centre, L, track } = layout;

  // The no-go zone, a wedge pointing into the wind.
  if (noGo !== null) {
    const r = L * 1.05;
    ctx.fillStyle = c.accent;
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.moveTo(centre[0], centre[1]);
    ctx.arc(centre[0], centre[1], r, -Math.PI / 2 - noGo * DEG, -Math.PI / 2 + noGo * DEG);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    label(ctx, 'no-go zone', [centre[0], centre[1] - r - 10], c.accent, 'center');
  }

  const { fwd, right } = boatAxes(beta);
  const bow = add(centre, fwd, L / 2);
  const stern = add(centre, fwd, -L / 2);

  // The track ahead.
  ctx.strokeStyle = c.muted;
  ctx.setLineDash([3, 6]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bow[0], bow[1]);
  const far = add(bow, fwd, Math.min(L * track, reach(bow, fwd, [8, 8, layout.sea - 8, layout.seaBottom - 8])));
  ctx.lineTo(far[0], far[1]);
  ctx.stroke();
  ctx.setLineDash([]);

  // The hull: a pointed bow and a square stern.
  const beam = L * 0.17;
  ctx.fillStyle = c.panel;
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const pts = [
    bow,
    add(add(centre, fwd, L * 0.12), right, beam),
    add(stern, right, beam * 0.8),
    add(stern, right, -beam * 0.8),
    add(add(centre, fwd, L * 0.12), right, -beam),
  ];
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.quadraticCurveTo(...add(add(bow, fwd, -L * 0.15), right, beam), ...pts[1]);
  ctx.lineTo(...pts[2]);
  ctx.lineTo(...pts[3]);
  ctx.lineTo(...pts[4]);
  ctx.quadraticCurveTo(...add(add(bow, fwd, -L * 0.15), right, -beam), ...pts[0]);
  ctx.fill();
  ctx.stroke();

  // The sail, along the boom, out to the right by the sheeting angle.
  const mast = add(centre, fwd, L * 0.18);
  const sheet = Math.max(0, Math.min(Math.PI / 2, state.sheet));
  const boomDir = comb(fwd, -Math.cos(sheet), right, Math.sin(sheet));
  const clew = add(mast, boomDir, L * 0.5);
  const bulge = add(add(mast, boomDir, L * 0.25), comb(fwd, Math.sin(sheet), right, Math.cos(sheet)), L * 0.05);
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mast[0], mast[1]);
  ctx.quadraticCurveTo(bulge[0], bulge[1], clew[0], clew[1]);
  ctx.stroke();
  ctx.fillStyle = c.ink;
  ctx.beginPath();
  ctx.arc(mast[0], mast[1], 4, 0, 2 * Math.PI);
  ctx.fill();

  // The forces on the sail, drawn from its middle: its whole push, and that
  // push split into drive along the heading and a sideways shove.
  const at = add(mast, boomDir, L * 0.25);
  const k = fitScale([Math.hypot(state.drive, state.side)], L * 0.55);
  if (k > 0) {
    const tipDrive = add(at, fwd, state.drive * k);
    const tipSide = add(at, right, state.side * k);
    const tipAll = add(tipDrive, right, state.side * k);
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(tipDrive[0], tipDrive[1]);
    ctx.lineTo(tipAll[0], tipAll[1]);
    ctx.lineTo(tipSide[0], tipSide[1]);
    ctx.stroke();
    ctx.setLineDash([]);
    arrow(ctx, at, tipAll, c.ink, 2.5);
    arrow(ctx, at, tipDrive, c.go, 3);
    if (state.side * k > 4) arrow(ctx, at, tipSide, c.muted, 2);
    label(ctx, `drive ${forceText(state.drive)}`, add(tipDrive, fwd, 16), c.go, 'center', c.panel);
    if (state.side * k > 4) {
      label(ctx, `sideways ${forceText(state.side)}`, add(tipSide, right, 16), c.muted,
        right[0] >= 0 ? 'left' : 'right', c.panel);
    }
  }

  // The triangle of winds: true wind, plus the headwind of the boat's own
  // motion, gives the apparent wind.
  const { panel } = layout;
  ctx.strokeStyle = c.rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(...panel);
  label(ctx, 'the wind on board', [panel[0] + 10, panel[1] + 16], c.ink);
  const V = state.speed;
  const s = fitScale([W, V, state.apparent], Math.min(panel[2] * 0.6, panel[3] * 0.62));
  // Where the apparent wind's arrow ends up, so the triangle can be centred.
  const trueVec = [0, W * s];
  const headVec = [-fwd[0] * V * s, -fwd[1] * V * s];
  const sum = add(trueVec, headVec);
  const xs = [0, trueVec[0], sum[0]];
  const ys = [0, trueVec[1], sum[1]];
  const ox = panel[0] + panel[2] / 2 - (Math.min(...xs) + Math.max(...xs)) / 2;
  const oy = panel[1] + 20 + panel[3] / 2 - (Math.min(...ys) + Math.max(...ys)) / 2;
  const p0 = [ox, oy];
  const p1 = add(p0, trueVec);
  const p2 = add(p1, headVec);
  arrow(ctx, p0, p1, c.wind, 2.5);
  if (V * s > 2) arrow(ctx, p1, p2, c.muted, 2.5);
  arrow(ctx, p0, p2, c.accent, 3);
  const middle = [(p0[0] + p1[0] + p2[0]) / 3, (p0[1] + p1[1] + p2[1]) / 3];
  const moving = V * s > 2;
  // With no boat speed the triangle is a single line: true wind on its left,
  // apparent wind on its right.
  const spot = (a, b, side) => besideMid(a, b, moving ? middle : [a[0] + side, a[1]]);
  let t = spot(p0, p1, 1);
  label(ctx, 'true', t.at, c.wind, t.align, c.panel);
  if (moving) {
    t = spot(p1, p2, 1);
    label(ctx, 'boat\'s headwind', t.at, c.muted, t.align, c.panel);
  }
  t = spot(p0, p2, -1);
  label(ctx, `apparent ${state.apparent.toFixed(1)} m/s`, t.at, c.accent, t.align, c.panel);
}

// Where the parts of the scene go. A wide canvas puts the wind triangle to
// the right of the boat; a tall one, on a phone, puts it underneath.
export function sceneLayout(w, h) {
  if (h > w) {
    return {
      sea: w,
      seaBottom: h * 0.62,
      centre: [w * 0.5, h * 0.36],
      L: Math.min(w * 0.42, h * 0.27),
      track: 0.45,
      panel: [16, h * 0.64, w - 32, h * 0.36 - 16],
    };
  }
  return {
    sea: w * 0.64,
    seaBottom: h,
    centre: [w * 0.33, h * 0.56],
    L: Math.min(w * 0.26, h * 0.4),
    track: 1,
    panel: [w * 0.68, 24, w * 0.3, h - 48],
  };
}

// Nice ring spacing for a polar whose fastest point is `top` times the wind.
export function ringStep(top) {
  if (top <= 0.8) return 0.2;
  if (top <= 1.6) return 0.25;
  if (top <= 3) return 0.5;
  return 1;
}

// The polar diagram: speed for the wind against heading, both tacks, with the
// wind's own speed as a ring, the current heading, and the headings of best
// progress up and down wind. `data` = { points, W, heading: { deg, speed },
// up, down } with `up` and `down` from bestVmg(), and `speed` null to leave
// out the boat's dot.
export function drawPolar(ctx, w, h, data, colours) {
  const { points, W, heading, up, down } = data;
  const c = colours;
  ctx.clearRect(0, 0, w, h);
  ctx.font = '13px Georgia, serif';
  ctx.textBaseline = 'middle';
  const top = Math.max(1e-9, ...points.map((p) => p.speed / W));
  const step = ringStep(top);
  const rings = Math.max(1, Math.ceil(top / step - 1e-9));
  const outer = rings * step;
  const R = Math.min(w / 2 - 80, h / 2 - 34);
  const cx = w / 2;
  const cy = h / 2;
  const at = (deg, r) => [cx + Math.sin(deg * DEG) * (r / outer) * R, cy - Math.cos(deg * DEG) * (r / outer) * R];

  ctx.strokeStyle = c.rule;
  ctx.fillStyle = c.muted;
  ctx.lineWidth = 1;
  ctx.textAlign = 'left';
  for (let i = 1; i <= rings; i += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, (R * i) / rings, 0, 2 * Math.PI);
    ctx.stroke();
    const r = i * step;
    label(ctx, `${Number(r.toFixed(2))}×`, [cx - (R * i) / rings, cy + 12], c.muted, 'center', c.panel);
    ctx.strokeStyle = c.rule;
    ctx.lineWidth = 1;
  }
  for (let d = 0; d < 360; d += 30) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const e = at(d, outer);
    ctx.lineTo(e[0], e[1]);
    ctx.stroke();
    if (d <= 180) {
      const t = at(d, outer * 1.09);
      ctx.textAlign = d === 0 || d === 180 ? 'center' : 'left';
      ctx.fillText(`${d}°`, t[0], t[1]);
    }
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = c.wind;
  ctx.fillText('wind from the top ↓', 12, 16);

  // As fast as the wind.
  if (outer >= 1) {
    ctx.strokeStyle = c.wind;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R / outer, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The curve, on both tacks.
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2.5;
  for (const sign of [1, -1]) {
    ctx.beginPath();
    points.forEach((p, i) => {
      const q = at(sign * p.deg, p.speed / W);
      if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    });
    ctx.stroke();
  }

  // Best progress up and down wind: the curve's highest and lowest points.
  ctx.strokeStyle = c.go;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([2, 4]);
  for (const best of [up, down]) {
    if (best.deg === null) continue;
    const p = points.find((q) => q.deg === best.deg);
    const q = at(best.deg, p.speed / W);
    ctx.beginPath();
    ctx.moveTo(at(-best.deg, p.speed / W)[0], q[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Labelled on the left-hand tack, so they never sit under the boat's dot.
  for (const [best, name] of [[up, 'best upwind'], [down, 'best downwind']]) {
    if (best.deg === null) continue;
    const p = points.find((q) => q.deg === best.deg);
    const q = at(best.deg, p.speed / W);
    const m = at(-best.deg, p.speed / W);
    ctx.fillStyle = c.go;
    for (const z of [q, m]) {
      ctx.beginPath();
      ctx.arc(z[0], z[1], 4, 0, 2 * Math.PI);
      ctx.fill();
    }
    label(ctx, `${name}, ${best.deg}°`, [m[0] - 9, m[1]], c.go, 'right', c.panel);
  }

  // The boat now on screen: its heading, and its speed when it is known for
  // this polar's craft and wind.
  const q = heading.speed === null ? null : at(heading.deg, heading.speed / W);
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  const e = at(heading.deg, outer);
  ctx.lineTo(e[0], e[1]);
  ctx.stroke();
  if (!q) return;
  ctx.fillStyle = c.ink;
  ctx.beginPath();
  ctx.arc(q[0], q[1], 5.5, 0, 2 * Math.PI);
  ctx.fill();
}
