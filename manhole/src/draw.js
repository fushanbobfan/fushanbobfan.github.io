import { TURN, outline, reach } from './shape.js';
import { MOST, carry, roll } from './roll.js';
import { bit, seat } from './drill.js';
import { HOLE, halfway, trial } from './cover.js';

export const COVER = { width: 1000, height: 420, hole: { x: 330, y: 210, scale: 285 }, face: { x: 795, y: 200, scale: 250 } };
export const ROLL = { width: 1000, height: 320, ground: 278, scale: 120, apart: 250, plank: 500, thick: 14 };

export const DRILL = { width: 1000, height: 420, whole: { x: 130, y: 380, scale: 340 }, near: { x: 610, y: 380, scale: 1360, part: 0.25 } };

export const EDIT = { width: 1000, height: 420, x: 500, y: 210, scale: 285 };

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

// All the places the bit has been in, up to two degrees apart. Once it looks as it did at first, it
// only passes over the same places again.
export function passes(shape, turned) {
  const points = outline(shape, Math.PI / 60);
  const last = Math.min(turned, shape.again ?? 0);
  const steps = Math.ceil((last * 180) / TURN);
  return Array.from({ length: steps + 1 }, (_, i) => bit(points, shape, steps ? (last * i) / steps : 0));
}

// What a sharp corner cuts between one place and the next, as thin triangles from the middle.
function slivers(ctx, places, corner, put) {
  ctx.beginPath();
  places.slice(1).forEach((points, i) => {
    const before = places[i];
    ctx.moveTo(...put([0.5, 0.5]));
    ctx.lineTo(...put(before[corner]));
    ctx.lineTo(...put(points[corner]));
  });
  ctx.fill();
}

export function drawDrill(ctx, shape, turned, colours) {
  ctx.fillStyle = colours.street;
  ctx.fillRect(0, 0, DRILL.width, DRILL.height);
  const cut = passes(shape, turned);
  const now = bit(outline(shape), shape, turned);
  const middle = seat(shape, turned);
  // Among the points of the outline, those where an arc of radius 0 stands.
  const plain = outline(shape, Math.PI / 60);
  const corners = shape.arcs.filter(({ r }) => r < 1e-9).map(({ x, y }) => plain.findIndex((point) => Math.hypot(point[0] - x, point[1] - y) < 1e-9));
  const round = Array.from({ length: 361 }, (_, i) => seat(shape, (i * TURN) / 360));
  for (const { x: left, y: foot, scale, part = 1 } of [DRILL.whole, DRILL.near]) {
    const put = ([x, y]) => [left + x * scale, foot - y * scale];
    const size = part * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, foot - size, size, size);
    ctx.clip();
    ctx.fillStyle = colours.wood;
    ctx.fillRect(left, foot - size, size, size);
    ctx.fillStyle = colours.hole;
    for (const points of cut) {
      trace(ctx, points.map(put));
      ctx.fill();
    }
    for (const corner of corners) slivers(ctx, cut, corner, put);
    iron(ctx, now.map(put), put([middle.x, middle.y]), colours);
    ctx.strokeStyle = colours.trace;
    ctx.lineWidth = 3;
    trace(ctx, round.map(({ x, y }) => put([x, y])));
    ctx.stroke();
    ctx.fillStyle = colours.trace;
    ctx.beginPath();
    ctx.arc(...put([middle.x, middle.y]), 7, 0, TURN);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = colours.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(left, foot - size, size, size);
  }
  // Which part of the square the close view shows.
  const { whole, near } = DRILL;
  ctx.strokeStyle = colours.dash;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(whole.x, whole.y - near.part * whole.scale, near.part * whole.scale, near.part * whole.scale);
  line(ctx, [whole.x + near.part * whole.scale, whole.y], [near.x, near.y]);
  line(ctx, [whole.x + near.part * whole.scale, whole.y - near.part * whole.scale], [near.x, near.y - near.part * near.scale]);
  ctx.setLineDash([]);
}

// The shape with the lines of its star, and a knob on every corner. `centre` is the point of the
// star that lies in the middle of the picture.
export const onEdit = ([x, y], [cx, cy]) => [EDIT.x + (x - cx) * EDIT.scale, EDIT.y - (y - cy) * EDIT.scale];
export const offEdit = ([x, y], [cx, cy]) => [cx + (x - EDIT.x) / EDIT.scale, cy - (y - EDIT.y) / EDIT.scale];

export function drawOwn(ctx, shape, joints, centre, chosen, colours) {
  ctx.fillStyle = colours.street;
  ctx.fillRect(0, 0, EDIT.width, EDIT.height);
  // The shape is centred on its own middle, and its first arc on the first joint.
  const [dx, dy] = [joints[0][0] - shape.arcs[0].x, joints[0][1] - shape.arcs[0].y];
  trace(ctx, outline(shape).map(([x, y]) => onEdit([x + dx, y + dy], centre)));
  ctx.fillStyle = colours.iron;
  ctx.fill();
  const knobs = joints.map((joint) => onEdit(joint, centre));
  trace(ctx, knobs);
  ctx.strokeStyle = colours.rib;
  ctx.lineWidth = 3;
  ctx.stroke();
  knobs.forEach(([x, y], i) => {
    ctx.beginPath();
    ctx.arc(x, y, i === chosen ? 15 : 11, 0, TURN);
    ctx.fillStyle = i === chosen ? colours.trace : colours.line;
    ctx.fill();
  });
}
