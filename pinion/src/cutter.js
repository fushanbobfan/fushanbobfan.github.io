// The picture of a rack that cuts a wheel, and a closer look at one tooth as it takes shape.
import { carved, neck, rack } from './cut.js';

export const CUTTER = { width: 1000, height: 420, stage: 590, margin: 14, lens: { x: 796, y: 210, r: 190, mm: 46 } };
// Places of the rack that are drawn while one tooth goes by. A small wheel turns further meanwhile.
const steps = ({ teeth }) => Math.max(16, Math.ceil(300 / teeth));
// The tooth in the closer look, counted from the one that the rack meets first.
const WATCHED = 2;

// The places that the rack has been in so far, `done` counting teeth.
export function rolls(wheel, done) {
  const list = [];
  for (let n = 0; n < done * steps(wheel); n += 1) list.push((n / steps(wheel)) * wheel.step);
  list.push(done * wheel.step);
  return list;
}

export function stage({ tip }) {
  const { stage: width, height, margin } = CUTTER;
  const above = 14;
  const scale = Math.min((height - 2 * margin) / (2 * tip + above), (width - 2 * margin) / (2 * tip));
  return { scale, x: width / 2, y: height - margin - tip * scale };
}

const follow = (ctx, points) => points.forEach(([x, y], n) => (n ? ctx.lineTo(x, -y) : ctx.moveTo(x, -y)));

// The rack as a filled shape, in millimetres around the wheel's centre.
function rackPath(ctx, wheel, roll, wide, high) {
  const edge = rack(wheel, roll, -wide, wide);
  ctx.beginPath();
  follow(ctx, edge);
  ctx.lineTo(edge.at(-1)[0], -high);
  ctx.lineTo(edge[0][0], -high);
  ctx.closePath();
}

// The blank without all that the rack has taken from it. Drawn in the blank's own frame.
function rest(ctx, wheel, places, colours, lines) {
  const wide = Math.sqrt(wheel.tip ** 2 - wheel.root ** 2);
  ctx.fillStyle = colours.left;
  ctx.beginPath();
  ctx.arc(0, 0, wheel.tip, 0, 2 * Math.PI);
  ctx.fill();
  for (const roll of places) {
    ctx.save();
    ctx.rotate(-roll);
    rackPath(ctx, wheel, roll, wide, wheel.tip + 1);
    ctx.fillStyle = lines ? colours.lens : colours.ground;
    ctx.fill();
    ctx.restore();
  }
  if (!lines) return;
  ctx.strokeStyle = colours.grid;
  ctx.lineWidth = lines;
  for (const roll of places) {
    ctx.save();
    ctx.rotate(-roll);
    ctx.beginPath();
    follow(ctx, rack(wheel, roll, -wide, wide));
    ctx.stroke();
    ctx.restore();
  }
}

export function drawCutter(ctx, { wheel, done }, colours) {
  const { width, height, lens, stage: edge } = CUTTER;
  const places = rolls(wheel, done);
  const roll = done * wheel.step;
  ctx.fillStyle = colours.ground;
  ctx.fillRect(0, 0, width, height);

  const { scale, x, y } = stage(wheel);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, edge, height);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.save();
  ctx.rotate(roll);
  rest(ctx, wheel, places, colours, 0);
  ctx.fillStyle = colours.hole;
  ctx.strokeStyle = colours.leftEdge;
  ctx.lineWidth = 1.5 / scale;
  for (const [far, size] of [[0, 0.16], [0.5, 0.1]]) {
    ctx.beginPath();
    ctx.arc(0, -far * wheel.root, size * wheel.root, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  rackPath(ctx, wheel, roll, edge / scale, wheel.pitch + 60);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = colours.right;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = colours.rightEdge;
  ctx.lineWidth = 1.5 / scale;
  ctx.stroke();
  ctx.restore();

  // One tooth from close by, standing still while the rack passes.
  ctx.save();
  ctx.beginPath();
  ctx.arc(lens.x, lens.y, lens.r, 0, 2 * Math.PI);
  ctx.fillStyle = colours.lens;
  ctx.fill();
  ctx.clip();
  const zoom = (2 * lens.r) / lens.mm;
  ctx.translate(lens.x, lens.y + ((wheel.tip + wheel.root) / 2) * zoom);
  ctx.scale(zoom, zoom);
  ctx.rotate(WATCHED * wheel.step);
  rest(ctx, wheel, places, colours, 1 / zoom);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(lens.x, lens.y, lens.r, 0, 2 * Math.PI);
  ctx.strokeStyle = colours.words;
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function cutText(wheel) {
  const gone = carved(wheel);
  if (gone < 1e-5) return `With ${wheel.teeth} teeth the curve stays as the sides of the rack have cut it.`;
  const thin = Math.round(neck(wheel) * 100);
  const size = gone < 0.05 ? 'less than 0.05 mm' : `${gone.toFixed(2)} mm`;
  const foot = thin < 100 ? ` Below its middle the tooth has a neck, ${thin}% as wide as the middle.` : '';
  return `With ${wheel.teeth} teeth the corners of the rack dig into the feet and carve ${size} off the start of the curve.${foot}`;
}
