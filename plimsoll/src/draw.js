// Drawing: the heeled hull in the water with G, B and the righting lever, and
// the GZ curve. Each takes a 2D context and plain data.

// The view spans 20 m each way with the water surface across the middle: a
// hull 10 m wide and 6 m deep, at any draft, height of G and heel, reaches
// at most 9.7 m above the surface, 8.9 m below it and 7.8 m to either side of G.
export const SCENE_METRES = { across: 20, down: 20 };
export const CURVE_PAD = { left: 58, right: 18, top: 16, bottom: 44 };
const DEG = Math.PI / 180;

export function sceneScale(width, height) {
  return Math.min(width / SCENE_METRES.across, height / SCENE_METRES.down);
}

// Earth-frame metres (G at the origin, y up) to canvas pixels. The water
// surface stays at the same height on the canvas and the hull rises and sinks
// round it, so G sits `level` metres below the surface.
export function sceneMap(width, height, level) {
  const s = sceneScale(width, height);
  const waterY = height * 0.5;
  const gx = width / 2;
  const gy = waterY + level * s;
  return { s, waterY, toPx: ([x, y]) => [gx + x * s, gy - y * s] };
}

function path(ctx, pts, toPx) {
  ctx.beginPath();
  pts.forEach((p, i) => {
    const [x, y] = toPx(p);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function arrow(ctx, [x0, y0], [x1, y1], colour, width = 2.5) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const head = 10;
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - Math.cos(a) * head * 0.8, y1 - Math.sin(a) * head * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.4), y1 - head * Math.sin(a - 0.4));
  ctx.lineTo(x1 - head * Math.cos(a + 0.4), y1 - head * Math.sin(a + 0.4));
  ctx.closePath();
  ctx.fill();
}

function label(ctx, text, x, y, colour, align = 'left', baseline = 'middle') {
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

// The metacentre at a finite heel: where the vertical through B meets the
// centreline. Close to upright it tends to the metacentre M of GM. Returns
// null near upright, past 30 degrees, or when it falls far off the hull.
export function metacentreAt(phi, b) {
  const s = Math.sin(phi);
  if (Math.abs(phi) < 1 * DEG || Math.abs(phi) > 30 * DEG) return null;
  const t = -b[0] / s;
  if (Math.abs(t) > 9) return null;
  return [-t * s, t * Math.cos(phi)];
}

export function drawScene(ctx, { float, righting, palette, metres }) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const { s, waterY, toPx } = sceneMap(width, height, float.level);
  ctx.font = '14px Georgia, serif';

  // Hull, then the wetted part, then the water over both.
  path(ctx, float.hull, toPx);
  ctx.fillStyle = palette.hull;
  ctx.fill();
  if (float.wet.length) {
    path(ctx, float.wet, toPx);
    ctx.fillStyle = palette.wet;
    ctx.fill();
  }
  ctx.fillStyle = palette.water;
  ctx.fillRect(0, waterY, width, height - waterY);
  ctx.strokeStyle = palette.surface;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.lineTo(width, waterY);
  ctx.stroke();
  path(ctx, float.hull, toPx);
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 2;
  ctx.stroke();

  // The hull's centreline, from below the keel to above the deck. It runs
  // through G unless cargo has moved G to one side.
  const up = [-Math.sin(float.phi), Math.cos(float.phi)];
  const across = [Math.cos(float.phi), Math.sin(float.phi)];
  const kg = float.kg;
  const off = -(float.tcg || 0);
  const along = (t) => [off * across[0] + t * up[0], off * across[1] + t * up[1]];
  const c0 = toPx(along(-kg - 1));
  const c1 = toPx(along(9 - kg));
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = palette.muted;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(...c0);
  ctx.lineTo(...c1);
  ctx.stroke();
  ctx.setLineDash([]);

  const g = toPx([0, 0]);
  const b = toPx(float.b);
  const force = 3 * s;

  // Weight down through G, buoyancy up through B.
  arrow(ctx, g, [g[0], g[1] + force], palette.weight);
  arrow(ctx, b, [b[0], b[1] - force], palette.buoy);

  // The lever: from G across to the line of buoyancy.
  if (Math.abs(float.gz) > 0.02) {
    const z = [b[0], g[1]];
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = palette.buoy;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(b[0], b[1]);
    ctx.lineTo(b[0], g[1] - force * 0.4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = righting > 0 ? palette.right : palette.wrong;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(...g);
    ctx.lineTo(...z);
    ctx.stroke();
    label(ctx, 'Z', z[0] + (z[0] > g[0] ? 6 : -6), z[1] + 12, palette.ink, z[0] > g[0] ? 'left' : 'right');
  }

  const m = float.tcg ? null : metacentreAt(float.phi, float.b);
  const mp = m && toPx(m);
  if (mp && mp[0] > 20 && mp[0] < width - 30 && mp[1] > 12 && mp[1] < height - 12) {
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.arc(mp[0], mp[1], 3.5, 0, 2 * Math.PI);
    ctx.fill();
    label(ctx, 'M', mp[0] + 8, mp[1], palette.ink);
  }

  // G as the usual quartered circle; B as a dot.
  const r = 7;
  ctx.fillStyle = palette.panel;
  ctx.beginPath();
  ctx.arc(g[0], g[1], r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = palette.weight;
  for (const start of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(...g);
    ctx.arc(g[0], g[1], r, start - float.phi, start - float.phi + Math.PI / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = palette.weight;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(g[0], g[1], r, 0, 2 * Math.PI);
  ctx.stroke();
  // G's label goes on the far side from B, clear of the lever.
  const away = b[0] < g[0] ? 1 : -1;
  label(ctx, 'G', g[0] + away * 12, g[1] - 12, palette.ink, away > 0 ? 'left' : 'right');

  ctx.fillStyle = palette.buoy;
  ctx.beginPath();
  ctx.arc(b[0], b[1], 6, 0, 2 * Math.PI);
  ctx.fill();
  label(ctx, 'B', b[0] - away * 10, b[1] + 12, palette.ink, away > 0 ? 'right' : 'left');

  label(ctx, metres.heel, 14, 20, palette.ink);
  if (metres.lever) label(ctx, metres.lever, 14, 42, righting > 0 ? palette.right : palette.wrong);
}

// Curve coordinates: heel 0 to 180 degrees across, GZ in metres up.
export function curveFrame(width, height, curve) {
  let lo = -0.5;
  let hi = 0.5;
  for (const [, g] of curve) {
    if (g < lo) lo = g;
    if (g > hi) hi = g;
  }
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const x0 = CURVE_PAD.left;
  const x1 = width - CURVE_PAD.right;
  const y0 = CURVE_PAD.top;
  const y1 = height - CURVE_PAD.bottom;
  return {
    lo, hi, x0, x1, y0, y1,
    x: (d) => x0 + (d / 180) * (x1 - x0),
    y: (g) => y1 - ((g - lo) / (hi - lo)) * (y1 - y0),
    heel: (px) => Math.min(180, Math.max(0, ((px - x0) / (x1 - x0)) * 180)),
  };
}

// A tick step for a range of metres, so ticks come every 30 to 80 pixels.
export function metreStep(range, pixels) {
  for (const s of [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5]) {
    if ((s / range) * pixels >= 30) return s;
  }
  return 10;
}

export function drawCurve(ctx, { curve, heel, gz, gm, features, palette, leverRule = 0.2, restLabel = 'loll' }) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const f = curveFrame(width, height, curve);
  ctx.font = '12px Georgia, serif';

  // Grid and axes.
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  for (let d = 0; d <= 180; d += 30) {
    ctx.beginPath();
    ctx.moveTo(f.x(d), f.y0);
    ctx.lineTo(f.x(d), f.y1);
    ctx.stroke();
    label(ctx, `${d}°`, f.x(d), f.y1 + 6, palette.muted, 'center', 'top');
  }
  const step = metreStep(f.hi - f.lo, f.y1 - f.y0);
  for (let g = Math.ceil(f.lo / step) * step; g <= f.hi; g += step) {
    const y = f.y(g);
    ctx.strokeStyle = Math.abs(g) < 1e-9 ? palette.muted : palette.rule;
    ctx.beginPath();
    ctx.moveTo(f.x0, y);
    ctx.lineTo(f.x1, y);
    ctx.stroke();
    label(ctx, `${Math.abs(g) < 1e-9 ? 0 : +g.toFixed(2)}`, f.x0 - 6, y, palette.muted, 'right');
  }
  label(ctx, 'heel', (f.x0 + f.x1) / 2, height - 6, palette.muted, 'center', 'bottom');
  ctx.save();
  ctx.translate(14, (f.y0 + f.y1) / 2);
  ctx.rotate(-Math.PI / 2);
  label(ctx, 'GZ (m)', 0, 0, palette.muted, 'center');
  ctx.restore();

  // Shade where GZ rights the ship and where it heels it further.
  const zero = f.y(0);
  for (const [sign, colour] of [[1, palette.rightFill], [-1, palette.wrongFill]]) {
    ctx.beginPath();
    ctx.moveTo(f.x(0), zero);
    for (const [d, g] of curve) ctx.lineTo(f.x(d), f.y(sign > 0 ? Math.max(0, g) : Math.min(0, g)));
    ctx.lineTo(f.x(180), zero);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  }

  // The slope at upright is GM: the tangent rises by GM in one radian. It
  // leaves the curve's own start, which is off zero when G is off the
  // centreline, and is drawn as far as it stays inside the chart.
  const radian = 180 / Math.PI;
  const start = curve[0][1];
  let reach = 180;
  if (gm > 0) reach = Math.min(reach, ((f.hi - start) / gm) * radian);
  if (gm < 0) reach = Math.min(reach, ((f.lo - start) / gm) * radian);
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = palette.muted;
  ctx.beginPath();
  ctx.moveTo(f.x(0), f.y(start));
  ctx.lineTo(f.x(reach), f.y(start + (gm * reach) / radian));
  ctx.stroke();
  ctx.setLineDash([]);
  if (f.y(start + gm) > f.y0 && f.y(start + gm) < f.y1) {
    ctx.strokeStyle = palette.muted;
    ctx.beginPath();
    ctx.moveTo(f.x(radian), f.y(start));
    ctx.lineTo(f.x(radian), f.y(start + gm));
    ctx.stroke();
    label(ctx, 'GM', f.x(radian) + 4, f.y(start + gm / 2), palette.muted);
  }

  // The least lever the rules ask for at 30 degrees or more.
  if (leverRule > f.lo && leverRule < f.hi) {
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(f.x(30), f.y(leverRule));
    ctx.lineTo(f.x(180), f.y(leverRule));
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, `${leverRule.toFixed(2)} m from 30°`, f.x(180) - 4, f.y(leverRule) - 8, palette.muted, 'right');
  }

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  curve.forEach(([d, g], i) => (i ? ctx.lineTo(f.x(d), f.y(g)) : ctx.moveTo(f.x(d), f.y(g))));
  ctx.stroke();

  const mark = (d, text) => {
    if (d === null) return;
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.arc(f.x(d), zero, 3.5, 0, 2 * Math.PI);
    ctx.fill();
    label(ctx, text, f.x(d), zero + 8, palette.ink, 'center', 'top');
  };
  mark(features.loll, restLabel);
  mark(features.vanishing, 'vanishing');
  if (features.maxAt !== null) {
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(f.x(features.maxAt), f.y(features.maxGz), 3.5, 0, 2 * Math.PI);
    ctx.fill();
  }

  // The chosen heel.
  const hx = f.x(heel);
  ctx.strokeStyle = palette.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(hx, f.y0);
  ctx.lineTo(hx, f.y1);
  ctx.stroke();
  ctx.fillStyle = gz > 0 ? palette.right : palette.wrong;
  ctx.beginPath();
  ctx.arc(hx, f.y(gz), 6, 0, 2 * Math.PI);
  ctx.fill();
}
