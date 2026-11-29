// The spring beside a dropped ball, and the chart of depth against time.

// Depth in metres to canvas pixels: the hand near the top edge, the floor
// near the bottom.
export function makeView(height, floor, margin = 36) {
  const top = margin;
  const scale = (height - 2 * margin) / floor;
  return { y: (depth) => top + depth * scale, scale, floor };
}

// Ticks of a round size, about `count` of them across `span`.
export function niceStep(span, count = 5) {
  const raw = span / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p;
  return 10 * p;
}

export function drawStage(ctx, scene, palette) {
  const { width, height } = ctx.canvas;
  const view = makeView(height, scene.floor);
  ctx.clearRect(0, 0, width, height);
  const cx = width * 0.42;
  const ballX = width * 0.8;
  const coilW = Math.min(64, width * 0.2);

  // Floor and a metre scale on the left.
  ctx.fillStyle = palette.rule;
  ctx.fillRect(0, view.y(scene.floor), width, height - view.y(scene.floor));
  ctx.strokeStyle = palette.muted;
  ctx.fillStyle = palette.muted;
  ctx.lineWidth = 1;
  ctx.font = '12px Georgia, serif';
  ctx.textBaseline = 'middle';
  const tick = niceStep(scene.floor, 6);
  for (let d = 0; d <= scene.floor + 1e-9; d += tick) {
    const y = view.y(d);
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(18, y);
    ctx.stroke();
    ctx.fillText(`${+d.toFixed(2)} m`, 22, y);
  }

  // The hand, or the place it let go.
  const handY = view.y(0);
  ctx.fillStyle = scene.held ? palette.hand : 'transparent';
  ctx.strokeStyle = palette.handEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, handY - 12, coilW * 0.55, 11, 0, 0, Math.PI * 2);
  if (scene.held) ctx.fill();
  ctx.setLineDash(scene.held ? [] : [4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Coils: the back half of every ring first, then the front halves.
  const x = scene.x;
  const ry = Math.max(2, coilW * 0.12);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = palette.coilBack;
  for (let i = 0; i < x.length; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, view.y(x[i]), coilW / 2, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = palette.coil;
  for (let i = 0; i < x.length; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, view.y(x[i]), coilW / 2, ry, 0, 0, Math.PI);
    ctx.stroke();
  }

  // The weight on the bottom, if any, drawn to scale and hanging from the
  // bottom coil, so it touches the floor exactly when the run lands.
  if (scene.weightRadius > 0) {
    const r = scene.weightRadius * view.scale;
    ctx.fillStyle = palette.weight;
    ctx.beginPath();
    ctx.arc(cx, view.y(x[x.length - 1]) + r, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Where the bottom hung before release.
  ctx.strokeStyle = palette.trail;
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.5;
  const y0 = view.y(scene.bottom0);
  ctx.beginPath();
  ctx.moveTo(cx - coilW, y0);
  ctx.lineTo(cx + coilW, y0);
  ctx.stroke();
  ctx.setLineDash([]);

  // The centre of mass, a diamond on the axis.
  const yc = view.y(scene.centre);
  ctx.fillStyle = palette.ink;
  ctx.beginPath();
  ctx.moveTo(cx - coilW / 2 - 16, yc);
  ctx.lineTo(cx - coilW / 2 - 10, yc - 6);
  ctx.lineTo(cx - coilW / 2 - 4, yc);
  ctx.lineTo(cx - coilW / 2 - 10, yc + 6);
  ctx.closePath();
  ctx.fill();

  // The ball let go from the hand's height at the same moment.
  ctx.fillStyle = palette.ball;
  ctx.beginPath();
  ctx.arc(ballX, view.y(Math.min(scene.ball, scene.floor)) - 9, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.muted;
  ctx.textAlign = 'center';
  ctx.fillText('ball', ballX, handY - 30);
  ctx.textAlign = 'left';
}

// Depth against time: the top, the bottom, the centre of mass and the ball,
// with the continuum spring's top and bottom as thin dashed lines.
export function chartScales(width, height, tEnd, depthEnd, pad = { l: 56, r: 16, t: 14, b: 34 }) {
  const w = width - pad.l - pad.r;
  const h = height - pad.t - pad.b;
  return {
    pad,
    x: (t) => pad.l + (t / tEnd) * w,
    y: (d) => pad.t + (d / depthEnd) * h,
    tEnd,
    depthEnd,
  };
}

// Keep what follows inside the plot area: the coil simulation can land a
// little after the smooth rope, whose landing sets the time axis.
function clipToPlot(ctx, s) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(s.x(0), s.y(0), s.x(s.tEnd) - s.x(0), s.y(s.depthEnd) - s.y(0));
  ctx.clip();
}

export function drawChart(ctx, chart, palette) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const s = chartScales(width, height, chart.tEnd, chart.depthEnd);
  ctx.font = '12px Georgia, serif';
  ctx.lineWidth = 1;

  // Axes and grid.
  ctx.strokeStyle = palette.rule;
  ctx.fillStyle = palette.muted;
  const dt = niceStep(chart.tEnd, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let t = 0; t <= chart.tEnd + 1e-9; t += dt) {
    ctx.beginPath();
    ctx.moveTo(s.x(t), s.y(0));
    ctx.lineTo(s.x(t), s.y(chart.depthEnd));
    ctx.stroke();
    ctx.fillText(`${+t.toFixed(3)} s`, s.x(t), s.y(chart.depthEnd) + 6);
  }
  const dd = niceStep(chart.depthEnd, 5);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let d = 0; d <= chart.depthEnd + 1e-9; d += dd) {
    ctx.beginPath();
    ctx.moveTo(s.x(0), s.y(d));
    ctx.lineTo(s.x(chart.tEnd), s.y(d));
    ctx.stroke();
    ctx.fillText(`${+d.toFixed(2)} m`, s.x(0) - 6, s.y(d));
  }

  // The moment the lump reaches the bottom.
  ctx.strokeStyle = palette.muted;
  ctx.setLineDash([2, 4]);
  ctx.beginPath();
  ctx.moveTo(s.x(chart.collapse), s.y(0));
  ctx.lineTo(s.x(chart.collapse), s.y(chart.depthEnd));
  ctx.stroke();
  ctx.setLineDash([]);

  const curve = (fn, colour, dash = [], widthPx = 2) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = widthPx;
    ctx.setLineDash(dash);
    ctx.beginPath();
    const n = 200;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * chart.tEnd;
      const d = Math.min(fn(t), chart.depthEnd);
      if (i === 0) ctx.moveTo(s.x(t), s.y(d));
      else ctx.lineTo(s.x(t), s.y(d));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };
  clipToPlot(ctx, s);
  const c = chart.continuum;
  curve(c.top, palette.muted, [5, 4], 1);
  curve(c.bottom, palette.muted, [5, 4], 1);

  const series = (key, colour, dash = []) => {
    const pts = chart.samples;
    if (pts.length < 2) return;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2.2;
    ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach((p, i) => {
      const xx = s.x(p.t);
      const yy = s.y(Math.min(p[key], chart.depthEnd));
      if (i === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  };
  series('ball', palette.ball, [2, 3]);
  series('centre', palette.ink, [7, 4]);
  series('top', palette.accent);
  series('bottom', palette.trail);
  ctx.restore();
}

// Every few coils' depth against time, with the smooth rope's lump edge. A
// coil's line runs flat while it waits and turns down when the edge reaches it.
export function drawPaths(ctx, chart, palette) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const s = chartScales(width, height, chart.tEnd, chart.depthEnd);
  ctx.font = '12px Georgia, serif';
  ctx.lineWidth = 1;
  ctx.strokeStyle = palette.rule;
  ctx.fillStyle = palette.muted;
  const dt = niceStep(chart.tEnd, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let t = 0; t <= chart.tEnd + 1e-9; t += dt) {
    ctx.beginPath();
    ctx.moveTo(s.x(t), s.y(0));
    ctx.lineTo(s.x(t), s.y(chart.depthEnd));
    ctx.stroke();
    ctx.fillText(`${+t.toFixed(3)} s`, s.x(t), s.y(chart.depthEnd) + 6);
  }
  const dd = niceStep(chart.depthEnd, 5);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let d = 0; d <= chart.depthEnd + 1e-9; d += dd) {
    ctx.beginPath();
    ctx.moveTo(s.x(0), s.y(d));
    ctx.lineTo(s.x(chart.tEnd), s.y(d));
    ctx.stroke();
    ctx.fillText(`${+d.toFixed(2)} m`, s.x(0) - 6, s.y(d));
  }

  clipToPlot(ctx, s);
  const pts = chart.samples;
  if (pts.length >= 2) {
    const lines = pts[0].coils.length;
    ctx.lineWidth = 1.2;
    for (let j = 0; j < lines; j++) {
      ctx.strokeStyle = j === lines - 1 ? palette.trail : palette.coil;
      ctx.beginPath();
      pts.forEach((p, i) => {
        const xx = s.x(p.t);
        const yy = s.y(Math.min(p.coils[j], chart.depthEnd));
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();
    }
  }

  // The smooth rope's lump edge, from the hand to the bottom.
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  const n = 160;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * chart.collapse;
    const d = chart.edge(t);
    if (i === 0) ctx.moveTo(s.x(t), s.y(d));
    else ctx.lineTo(s.x(t), s.y(d));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

// Which coils get a line: every `stride`-th from the top, and always the last.
export function pathCoils(n, stride) {
  const out = [];
  for (let i = 0; i < n - 1; i += stride) out.push(i);
  out.push(n - 1);
  return out;
}
