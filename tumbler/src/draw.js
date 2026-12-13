// Canvas drawing: the toy on the floor, and the height of its centre of
// mass over a full turn.

export const COLORS = {
  floor: '#6b5a48',
  body: '#e8c27a',
  shell: '#b5522c',
  edge: '#3b2f24',
  ballast: '#2e3440',
  G: '#c0392b',
  plumb: '#c0392b',
  turn: '#1e8449',
  grid: 'rgba(120, 110, 95, 0.25)',
  curve: '#2874a6',
  text: '#625b52',
};

export function clear(ctx) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
}

// Floor frame (metres, y up, contact at the origin) to canvas pixels.
export function sceneView(canvas, scale = 1500) {
  const ox = canvas.width / 2;
  const oy = canvas.height - 50;
  return {
    scale,
    toPx: (q) => ({ x: ox + q.x * scale, y: oy - q.y * scale }),
    toFloor: (px) => ({ x: (px.x - ox) / scale, y: (oy - px.y) / scale }),
    floorY: oy,
  };
}

function path(ctx, pts) {
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.closePath();
}

// The floor, with a tick every 2 cm. `travel` is how far the toy has rolled:
// the picture follows the toy, so the ticks slide back by that much.
export function drawFloor(ctx, view, travel = 0) {
  const y = view.floorY;
  ctx.fillStyle = 'rgba(107, 90, 72, 0.12)';
  ctx.fillRect(0, y, ctx.canvas.width, ctx.canvas.height - y);
  const gap = 0.02 * view.scale;
  const ox = view.toPx({ x: 0, y: 0 }).x;
  const first = ox - travel * view.scale;
  ctx.strokeStyle = 'rgba(107, 90, 72, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = first - Math.ceil((first - 0) / gap) * gap; x <= ctx.canvas.width; x += gap) {
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 8);
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.floor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(ctx.canvas.width, y);
  ctx.stroke();
  // A 5 cm scale bar.
  const len = 0.05 * view.scale;
  ctx.strokeStyle = COLORS.text;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, y + 30);
  ctx.lineTo(20 + len, y + 30);
  ctx.moveTo(20, y + 25);
  ctx.lineTo(20, y + 35);
  ctx.moveTo(20 + len, y + 25);
  ctx.lineTo(20 + len, y + 35);
  ctx.stroke();
  ctx.fillStyle = COLORS.text;
  ctx.font = '13px Georgia, serif';
  ctx.fillText('5 cm', 28 + len, y + 35);
}

// The toy: its outline (filled for a solid plate, a thick wall for a
// shell), a line along its own up axis, the ballast and the centre of mass.
export function drawToy(ctx, view, poseNow, toy) {
  const px = (q) => view.toPx(poseNow.toFloor(q));
  const pts = toy.outline.map(px);
  path(ctx, pts);
  if (toy.kind === 'shell') {
    ctx.fillStyle = 'rgba(232, 194, 122, 0.25)';
    ctx.fill();
    ctx.strokeStyle = COLORS.shell;
    ctx.lineWidth = 5;
    ctx.stroke();
  } else {
    ctx.fillStyle = COLORS.body;
    ctx.fill();
    ctx.strokeStyle = COLORS.edge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // The toy's own up axis, so a turn can be seen even on a disc.
  const top = px({ x: 0, y: toy.reach * 0.75 });
  const bottom = px({ x: 0, y: -toy.reach * 0.75 });
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = 'rgba(59, 47, 36, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bottom.x, bottom.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(59, 47, 36, 0.7)';
  ctx.beginPath();
  ctx.arc(top.x, top.y, 4, 0, 2 * Math.PI);
  ctx.fill();

  if (toy.share > 0) {
    const b = px(toy.ballast);
    ctx.fillStyle = COLORS.ballast;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 5 + 9 * Math.sqrt(toy.share), 0, 2 * Math.PI);
    ctx.fill();
  }
  return { ballast: px(toy.ballast) };
}

// The centre of mass with a plumb line to the floor, the contact point and
// an arrow for the way gravity turns the toy.
export function drawBalance(ctx, view, poseNow, G, dir) {
  const g = view.toPx(poseNow.toFloor(G));
  const c = view.toPx({ x: 0, y: 0 });
  ctx.strokeStyle = COLORS.plumb;
  ctx.setLineDash([3, 4]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(g.x, g.y);
  ctx.lineTo(g.x, view.floorY);
  ctx.stroke();
  ctx.setLineDash([]);
  // The centre-of-mass symbol: a circle with two opposite quarters filled.
  const r = 8;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(g.x, g.y, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = COLORS.G;
  for (const a of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.arc(g.x, g.y, r, a, a + Math.PI / 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = COLORS.G;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(g.x, g.y, r, 0, 2 * Math.PI);
  ctx.stroke();
  // Contact point.
  ctx.fillStyle = COLORS.floor;
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, 2 * Math.PI);
  ctx.fill();
  if (dir !== 0) {
    // A curved arrow above G showing the turn.
    const R = 34;
    const a0 = -Math.PI / 2 - 0.7;
    const a1 = -Math.PI / 2 + 0.7;
    ctx.strokeStyle = COLORS.turn;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(g.x, g.y, R, a0, a1);
    ctx.stroke();
    // Canvas angles run clockwise on screen, so a clockwise turn ends at a1.
    const end = dir < 0 ? a1 : a0;
    const tip = { x: g.x + R * Math.cos(end), y: g.y + R * Math.sin(end) };
    const along = dir < 0 ? end + Math.PI / 2 : end - Math.PI / 2;
    const ux = Math.cos(along);
    const uy = Math.sin(along);
    ctx.fillStyle = COLORS.turn;
    ctx.beginPath();
    ctx.moveTo(tip.x + 9 * ux, tip.y + 9 * uy);
    ctx.lineTo(tip.x - 6 * ux - 6 * uy, tip.y - 6 * uy + 6 * ux);
    ctx.lineTo(tip.x - 6 * ux + 6 * uy, tip.y - 6 * uy - 6 * ux);
    ctx.closePath();
    ctx.fill();
  }
}

// Plot of the height of G against the roll angle, -180 to 180 degrees.
// `reachHeight`, when given, is kept on the scale so the energy line is drawn
// at its true height.
export function plotView(canvas, prof, reachHeight = null) {
  const left = 56;
  const right = canvas.width - 16;
  const top = 22;
  const bottom = canvas.height - 34;
  let lo = Math.min(...prof.map((p) => p.height));
  let hi = Math.max(...prof.map((p) => p.height), reachHeight ?? -Infinity);
  const pad = Math.max((hi - lo) * 0.12, 0.002);
  lo -= pad;
  hi += pad;
  return {
    left,
    right,
    top,
    bottom,
    lo,
    hi,
    x: (theta) => left + ((theta + Math.PI) / (2 * Math.PI)) * (right - left),
    y: (h) => bottom - ((h - lo) / (hi - lo)) * (bottom - top),
    theta: (px) => ((px - left) / (right - left)) * 2 * Math.PI - Math.PI,
  };
}

export function drawPlot(ctx, pv, prof, rests, theta, reachHeight = null) {
  ctx.strokeStyle = COLORS.grid;
  ctx.fillStyle = COLORS.text;
  ctx.font = '12px Georgia, serif';
  ctx.lineWidth = 1;
  for (const deg of [-180, -90, 0, 90, 180]) {
    const x = pv.x((deg * Math.PI) / 180);
    ctx.beginPath();
    ctx.moveTo(x, pv.top);
    ctx.lineTo(x, pv.bottom);
    ctx.stroke();
    const label = deg === 0 ? 'upright' : `${deg > 0 ? '+' : ''}${deg}°`;
    ctx.fillText(label, x - ctx.measureText(label).width / 2, pv.bottom + 18);
  }
  const step = (pv.hi - pv.lo) > 0.04 ? 0.01 : 0.005;
  for (let h = Math.ceil(pv.lo / step) * step; h <= pv.hi; h += step) {
    const y = pv.y(h);
    ctx.beginPath();
    ctx.moveTo(pv.left, y);
    ctx.lineTo(pv.right, y);
    ctx.stroke();
    ctx.fillText(`${(h * 100).toFixed(1)}`, 8, y + 4);
  }
  ctx.fillText('cm', 8, pv.top - 4);

  ctx.strokeStyle = COLORS.curve;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  prof.forEach((p, i) => (i ? ctx.lineTo(pv.x(p.theta), pv.y(p.height)) : ctx.moveTo(pv.x(p.theta), pv.y(p.height))));
  ctx.stroke();

  for (const r of rests) {
    const xs = Math.abs(Math.abs(r.theta) - Math.PI) < 1e-6 ? [pv.x(-Math.PI), pv.x(Math.PI)] : [pv.x(r.theta)];
    for (const x of xs) {
      ctx.beginPath();
      ctx.arc(x, pv.y(r.height), 6, 0, 2 * Math.PI);
      if (r.stable) {
        ctx.fillStyle = COLORS.curve;
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = COLORS.curve;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  if (reachHeight !== null) {
    // Highest the centre of mass can climb: where the curve rises above
    // this line, the toy turns back.
    const y = pv.y(reachHeight);
    ctx.strokeStyle = COLORS.shell;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pv.left, y);
    ctx.lineTo(pv.right, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const x = pv.x(theta);
  ctx.strokeStyle = COLORS.G;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, pv.top);
  ctx.lineTo(x, pv.bottom);
  ctx.stroke();
}

export const MAP_COLORS = { 1: '#f0c987', 2: '#9cc3e0', 3: '#b5d99c', 4: '#d9a6c9' };

// The toy standing upright in its own frame, scaled to fit the canvas.
export function mapView(canvas, box) {
  const margin = 24;
  const scale = Math.min((canvas.width - 2 * margin) / (box.x1 - box.x0), (canvas.height - 2 * margin) / (box.y1 - box.y0));
  const cx = canvas.width / 2 - ((box.x0 + box.x1) / 2) * scale;
  const cy = canvas.height / 2 + ((box.y0 + box.y1) / 2) * scale;
  return {
    scale,
    toPx: (q) => ({ x: cx + q.x * scale, y: cy - q.y * scale }),
    toBody: (px) => ({ x: (px.x - cx) / scale, y: (cy - px.y) / scale }),
  };
}

// Paint each cell by how many stable rests a centre of mass there gives,
// then the outline, the evolute, the centre of mass and the weight.
export function drawMap(ctx, mv, data) {
  const { map, cols, rows, box, outline, evolute, G, ballast, share } = data;
  const cw = ((box.x1 - box.x0) / cols) * mv.scale;
  const ch = ((box.y1 - box.y0) / rows) * mv.scale;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = map[r * cols + c];
      if (v < 1) continue;
      ctx.fillStyle = MAP_COLORS[Math.min(v, 4)];
      const p = mv.toPx({ x: box.x0 + (c / cols) * (box.x1 - box.x0), y: box.y1 - (r / rows) * (box.y1 - box.y0) });
      ctx.fillRect(p.x, p.y, cw + 0.6, ch + 0.6);
    }
  }
  const line = (pts, close) => {
    ctx.beginPath();
    pts.forEach((q, i) => {
      const p = mv.toPx(q);
      if (i) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
    });
    if (close) ctx.closePath();
    ctx.stroke();
  };
  ctx.strokeStyle = COLORS.edge;
  ctx.lineWidth = 2;
  line(outline, true);
  // Only the part of the evolute inside the outline matters: the centre of
  // mass cannot leave the toy.
  ctx.save();
  ctx.beginPath();
  outline.forEach((q, i) => {
    const p = mv.toPx(q);
    if (i) ctx.lineTo(p.x, p.y);
    else ctx.moveTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = '#7a3e9d';
  ctx.lineWidth = 1.5;
  line(evolute, true);
  ctx.restore();

  if (share > 0) {
    const b = mv.toPx(ballast);
    ctx.fillStyle = COLORS.ballast;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4 + 6 * Math.sqrt(share), 0, 2 * Math.PI);
    ctx.fill();
  }
  const g = mv.toPx(G);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = COLORS.G;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(g.x, g.y, 7, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.G;
  for (const a of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.arc(g.x, g.y, 7, a, a + Math.PI / 2);
    ctx.closePath();
    ctx.fill();
  }
}
