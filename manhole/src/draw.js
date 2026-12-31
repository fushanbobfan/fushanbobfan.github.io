import { outline, reach } from './shape.js';
import { MOST, carry, roll } from './roll.js';
import { HOLE, halfway, trial } from './cover.js';

export const COVER = { width: 1000, height: 420, hole: { x: 330, y: 210, scale: 285 }, face: { x: 795, y: 200, scale: 250 } };
export const ROLL = { width: 1000, height: 320, ground: 278, scale: 120, apart: 250, plank: 500, thick: 14 };

export const COLOURS = {
  light: { street: '#d8dadb', hole: '#24292d', ring: '#8e979d', iron: '#5b6770', rib: '#8b98a1', line: '#24292d', stop: '#c8371f', pass: '#1c7f6d', wood: '#c89a5d', box: '#a8743a', trace: '#b06a00', dash: '#6b757b' },
  dark: { street: '#33393d', hole: '#0a0c0d', ring: '#79848b', iron: '#7e8c96', rib: '#aebac2', line: '#eef1f2', stop: '#ff7a5f', pass: '#5fd6bf', wood: '#a87d47', box: '#7e5a30', trace: '#f0b04a', dash: '#a5afb5' },
};

function trace(ctx, points, close = true) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
}

const line = (ctx, from, to) => {
  trace(ctx, [from, to], false);
  ctx.stroke();
};

// An iron cover, with ribs that follow its edge.
function iron(ctx, points, middle, colours) {
  trace(ctx, points);
  ctx.fillStyle = colours.iron;
  ctx.fill();
  ctx.strokeStyle = colours.rib;
  ctx.lineWidth = 3;
  for (const share of [0.82, 0.55, 0.28]) {
    trace(ctx, points.map(([x, y]) => [middle[0] + (x - middle[0]) * share, middle[1] + (y - middle[1]) * share]));
    ctx.stroke();
  }
}

// The bar seen from above: its two ends, and the two places where the edge of the hole cuts it.
export function bar(shape, stood, way) {
  const { cover, hole, falls } = trial(shape, stood, way);
  const [x, y] = halfway(shape, way).map((c) => c * HOLE);
  const at = (far) => [COVER.hole.x + (x + far * Math.cos(way)) * COVER.hole.scale, COVER.hole.y - (y + far * Math.sin(way)) * COVER.hole.scale];
  return { ends: [at(-cover / 2), at(cover / 2)], cuts: [at(-hole / 2), at(hole / 2)], falls };
}

export function drawCover(ctx, shape, { stood, way }, colours) {
  ctx.fillStyle = colours.street;
  ctx.fillRect(0, 0, COVER.width, COVER.height);

  const { hole, face } = COVER;
  const points = outline(shape);
  for (const [size, colour] of [[1, colours.ring], [HOLE, colours.hole]]) {
    trace(ctx, points.map(([x, y]) => [hole.x + x * size * hole.scale, hole.y - y * size * hole.scale]));
    ctx.fillStyle = colour;
    ctx.fill();
  }
  const { ends, cuts, falls } = bar(shape, stood, way);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 16;
  ctx.strokeStyle = falls ? colours.pass : colours.rib;
  line(ctx, ...ends);
  if (!falls) {
    ctx.strokeStyle = colours.stop;
    line(ctx, ends[0], cuts[0]);
    line(ctx, cuts[1], ends[1]);
  }

  // The cover as it stands on its edge, with the way across that lies level.
  const [c, s] = [Math.cos(stood), Math.sin(stood)];
  const put = ([x, y]) => [face.x + (x * c + y * s) * face.scale, face.y - (y * c - x * s) * face.scale];
  iron(ctx, points.map(put), put([0, 0]), colours);
  const [left, right] = [face.x - reach(shape, stood + Math.PI) * face.scale, face.x + reach(shape, stood) * face.scale];
  ctx.strokeStyle = falls ? colours.pass : colours.stop;
  ctx.lineWidth = 4;
  line(ctx, [left, 16], [left, 404]);
  line(ctx, [right, 16], [right, 404]);
  line(ctx, [left, 396], [right, 396]);
}

export function drawRoll(ctx, shape, turned, colours) {
  const { scale, ground, apart, plank, thick } = ROLL;
  const spot = roll(shape, turned);
  const px = (x) => ROLL.width / 2 + x * scale;
  const py = (y) => ground - y * scale;
  ctx.fillStyle = colours.street;
  ctx.fillRect(0, 0, ROLL.width, ROLL.height);
  ctx.fillStyle = colours.ring;
  ctx.fillRect(0, ground, ROLL.width, ROLL.height - ground);

  const points = outline(shape);
  for (const side of [-1, 1]) {
    const put = (point) => {
      const [x, y] = carry(point, spot, turned);
      return [px(x) + (side * apart) / 2, py(y)];
    };
    iron(ctx, points.map(put), put([0, 0]), colours);
    // The way its middle goes.
    const way = Array.from({ length: 181 }, (_, i) => roll(shape, ((i - 90) / 90) * MOST));
    ctx.strokeStyle = colours.trace;
    ctx.lineWidth = 3;
    trace(ctx, way.map(({ x, y }) => [px(x) + (side * apart) / 2, py(y)]), false);
    ctx.stroke();
    ctx.fillStyle = colours.trace;
    ctx.beginPath();
    ctx.arc(...put([0, 0]), 6, 0, 2 * Math.PI);
    ctx.fill();
  }

  const top = py(spot.top);
  ctx.fillStyle = colours.wood;
  ctx.fillRect(px(spot.plank) - plank / 2, top - thick, plank, thick);
  ctx.fillStyle = colours.box;
  ctx.fillRect(px(spot.plank) - 34, top - thick - 46, 68, 46);
  ctx.strokeStyle = colours.dash;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  line(ctx, [0, py(1)], [ROLL.width, py(1)]);
  ctx.setLineDash([]);
}
