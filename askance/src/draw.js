// The picture as it should look, and the sheet of paper seen from straight above.
import { PLACE, RISE, eyeAt, smear } from './optics.js';
import { outlines } from './shapes.js';
import { PLANK, plankAt } from './view.js';
import { corners, endOf, lay, lengthOf } from './slant.js';

// The sheet, in centimetres from the middle of the mirror. It fits on A4 and on Letter paper.
export const SHEET = { left: -13.5, right: 13.5, near: -15.2, far: 3.8 };
export const PAPER = '#fdfcf7';
// Pixels to a centimetre in the picture of the sheet that the view looks things up in.
export const DENSE = 40;
export const PAD = { width: 420, height: 420 * RISE };

export const COLOURS = {
  light: { line: '#8a8578', path: '#a3258c', mirror: '#aeb9c0', rim: '#5d6a72', desk: [[150, 116, 84], [141, 108, 77]], wall: [226, 220, 208] },
  dark: { line: '#8a8578', path: '#a3258c', mirror: '#aeb9c0', rim: '#5d6a72', desk: [[84, 66, 52], [77, 60, 47]], wall: [34, 38, 42] },
};

const polygon = (ctx, points) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
};

// Fill every shape after sending each point of its outlines through `to`.
export function paint(ctx, shapes, to) {
  for (const shape of shapes) {
    ctx.fillStyle = shape.colour;
    for (const outline of outlines(shape)) polygon(ctx, outline.map(to));
  }
}

export const onPad = ([u, v]) => [u * PAD.width, PAD.height - v * PAD.width];
export const fromPad = (x, y) => [x / PAD.width, (PAD.height - y) / PAD.width];

export function drawPad(ctx, shapes) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PAD.width, PAD.height);
  paint(ctx, shapes, onPad);
}

// The sheet alone, bent for a mirror of this radius.
export function drawSheet(ctx, shapes, radius, dense = DENSE) {
  const eye = eyeAt(PLACE);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, (SHEET.right - SHEET.left) * dense, (SHEET.far - SHEET.near) * dense);
  paint(ctx, shapes, ([u, v]) => {
    const { x, y } = smear(u, v, radius, eye);
    return [(x - SHEET.left) * dense, (SHEET.far - y) * dense];
  });
}

// The mirror from above, and the way light takes from one spot on the paper to the eye.
export function drawPath(ctx, [u, v], radius, colours, dense = DENSE) {
  const at = ([x, y]) => [(x - SHEET.left) * dense, (SHEET.far - y) * dense];
  const [mx, my] = at([0, 0]);
  ctx.fillStyle = colours.mirror;
  ctx.strokeStyle = colours.rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(mx, my, radius * dense, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  const { x, y, turned } = smear(u, v, radius);
  ctx.strokeStyle = colours.path;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...at([x, y]));
  ctx.lineTo(...at(turned));
  ctx.lineTo(...at(eyeAt(PLACE)));
  ctx.stroke();
  ctx.fillStyle = colours.path;
  ctx.beginPath();
  ctx.arc(...at([x, y]), 9, 0, 2 * Math.PI);
  ctx.fill();
}

// The same spot on the picture.
export function drawRing(ctx, spot, colours) {
  ctx.strokeStyle = colours.path;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(...onPad(spot), 11, 0, 2 * Math.PI);
  ctx.stroke();
}

// The piece of desk under the picture that lies flat, no finer than a long one can afford.
const SPARE = 0.5;
export function lyingSheet(high) {
  const [across, along] = [endOf(high) + 2 * SPARE, lengthOf(high) + 2 * SPARE];
  const dense = Math.min(DENSE, 1800 / along);
  return { width: Math.ceil(across * dense), height: Math.ceil(along * dense), dense, left: -across / 2, far: along - SPARE };
}

// Drawn for an eye `high` above the desk. The paper ends where the standing picture would, or it is
// `cut` away wherever nothing is drawn.
export function drawLying(ctx, shapes, high, { width, height, dense, left, far }, cut, { desk }) {
  const at = ([x, y]) => [(x - left) * dense, (far - y) * dense];
  for (let x = left; x < left + width / dense;) {
    const next = (Math.floor(x / PLANK + 0.5) + 0.5) * PLANK + 1e-6;
    ctx.fillStyle = `rgb(${plankAt(desk, (x + next) / 2).join(',')})`;
    ctx.fillRect((x - left) * dense, 0, (next - x) * dense, height);
    x = next;
  }
  if (!cut) {
    ctx.fillStyle = PAPER;
    polygon(ctx, corners(high).map(at));
  }
  paint(ctx, shapes, ([u, v]) => at(lay(u, v, high)));
}
