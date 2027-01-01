import { landing, spotAt } from './fall.js';

export const SCENE = { width: 1000, height: 560, edge: 400, top: 70, floor: 510, rim: 12 };
const TURN = 2 * Math.PI;
const THICK = 0.012;
// In pixels. A small piece is cut from a thinner slice.
const thickness = (half, scale) => Math.max(7, Math.min(THICK, half * 0.4) * scale);

export const COLOURS = {
  light: { wall: '#d9e5ea', tile: '#c6d6dd', floor: '#8b6f5c', board: '#725847', wood: '#b98a5a', leg: '#9a6f45', crust: '#8a5426', bread: '#e2b575', butter: '#f6cf2f', safe: '#4d8fb0', knob: '#a3203f', words: '#22343c' },
  dark: { wall: '#1f2b31', tile: '#2a3940', floor: '#4a3a30', board: '#372a22', wood: '#8a6540', leg: '#6b4d30', crust: '#6e431f', bread: '#c79a5d', butter: '#f6cf2f', safe: '#3f7f9f', knob: '#ff5c80', words: '#e6eef1' },
};

// Pixels to a metre, so that the table fills the picture whatever its height, and the slice lands in
// it however far it flies. Its far end swings up to half its length above the table.
export function scaleFor({ path, half }, spot, height) {
  const reach = Math.max(path[0].x, spot.x) + half;
  const { width, edge, top, floor, rim } = SCENE;
  return Math.min((floor - top) / height, (floor - rim) / (height + half), (width - edge - 30) / reach);
}

// After its first edge has met the floor the slice flops over onto the nearer side, unless it still
// leans on the table.
export function settle(spot, half, height, later) {
  if (spot.leaning) return spot;
  const flat = Math.round(spot.turn / Math.PI) * Math.PI;
  const share = Math.min(1, later / 0.12) ** 2;
  const turn = spot.turn + (flat - spot.turn) * share;
  return { ...spot, turn, y: height - half * Math.abs(Math.sin(turn)) };
}

// The slice at any time, also after it has landed.
export function slice(tipped, spot, height, time) {
  return time < spot.time ? spotAt(tipped, time) : settle(spot, tipped.half, height, time - spot.time);
}

// A slice of toast, buttered on the side that is up at the start.
export function toast(ctx, at, { half, turn, scale, colours }) {
  const [long, thick] = [half * 2 * scale, thickness(half, scale)];
  ctx.save();
  ctx.translate(...at);
  ctx.rotate(turn);
  ctx.fillStyle = colours.crust;
  ctx.fillRect(-long / 2, -thick / 2, long, thick);
  ctx.fillStyle = colours.bread;
  ctx.fillRect(-long / 2 + 2, -thick / 2 + 2, long - 4, thick - 3);
  ctx.fillStyle = colours.butter;
  ctx.fillRect(-long / 2 + 1, -thick / 2 - 2, long - 2, Math.max(4, thick * 0.35));
  ctx.restore();
}

function kitchen(ctx, { top, scale, thick }, colours) {
  const { width, edge, floor } = SCENE;
  ctx.fillStyle = colours.wall;
  ctx.fillRect(0, 0, width, SCENE.height);
  ctx.strokeStyle = colours.tile;
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Wall tiles 25 cm wide show how large everything is.
  for (let x = edge % (scale / 4); x < width; x += scale / 4) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, floor);
  }
  for (let y = floor; y > 0; y -= scale / 4) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.fillStyle = colours.floor;
  ctx.fillRect(0, floor + thick / 2, width, SCENE.height - floor);
  ctx.fillStyle = colours.board;
  ctx.fillRect(0, floor + thick / 2, width, 4);
  ctx.fillStyle = colours.leg;
  ctx.fillRect(edge - 0.16 * scale, top + thick / 2, 0.05 * scale, floor - top);
  ctx.fillStyle = colours.wood;
  ctx.fillRect(0, top + thick / 2, edge, 0.03 * scale);
}

export function drawFall(ctx, { tipped, height, time }, colours) {
  const { half } = tipped;
  const spot = landing(tipped, height);
  const scale = scaleFor(tipped, spot, height);
  const top = SCENE.floor - height * scale;
  const at = ({ x, y }) => [SCENE.edge + x * scale, top + y * scale];
  kitchen(ctx, { top, scale, thick: thickness(half, scale) }, colours);

  // Where it has been, every 40 ms.
  ctx.globalAlpha = 0.3;
  for (let then = 0; then < Math.min(time, spot.time); then += 0.04) {
    const was = spotAt(tipped, then);
    toast(ctx, at(was), { half, turn: was.turn, scale, colours });
  }
  ctx.globalAlpha = 1;
  const now = slice(tipped, spot, height, time);
  toast(ctx, at(now), { half, turn: now.turn, scale, colours });

  // A dial beside it: how far it has turned, with the butter-down half marked.
  const [cx, cy, r] = [870, 150, 62];
  ctx.fillStyle = colours.tile;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TURN);
  ctx.fill();
  ctx.fillStyle = colours.butter;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = colours.knob;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + r * Math.sin(now.turn), cy - r * Math.cos(now.turn));
  ctx.stroke();
  ctx.fillStyle = colours.words;
  ctx.font = '600 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('butter up', cx, cy - r - 12);
  ctx.fillText('butter down', cx, cy + r + 26);
}
