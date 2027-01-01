// The picture of the map.
import { AXES, COLUMNS, ROWS, TALLEST } from './map.js';

export const MAP = { width: 1000, height: 480, left: 80, right: 980, top: 20, foot: 410 };
const TITLES = { out: 'middle past the edge, in cm', speed: 'push, in cm/s', size: 'length of the slice, in cm' };
const TICKS = { out: 1, speed: 25, size: 2 };

// A spot on the picture as a value along the bottom and a height, and back.
export function onMap(axis, slice, value, height) {
  const [low, high] = AXES[axis](slice);
  return [MAP.left + ((value - low) / (high - low)) * (MAP.right - MAP.left), MAP.foot - (height / TALLEST) * (MAP.foot - MAP.top)];
}
export function offMap(axis, slice, x, y) {
  const [low, high] = AXES[axis](slice);
  const within = (share) => Math.max(0, Math.min(1, share));
  return {
    value: low + within((x - MAP.left) / (MAP.right - MAP.left)) * (high - low),
    height: within((MAP.foot - y) / (MAP.foot - MAP.top)) * TALLEST,
  };
}

// Butter or blue, fainter the closer the slice came to landing on its other side.
export const shade = (turn) => {
  const down = -Math.cos(turn);
  return { down: down > 0, strength: 0.45 + 0.55 * Math.min(1, Math.abs(down) * 1.5) };
};

// A colour thinned with another. Cells that overlap a little would show as stripes if they were see-through.
function mix(colour, other, strength) {
  const part = (hex, i) => parseInt(hex.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(part(colour, i) * strength + part(other, i) * (1 - strength))).join(',')})`;
}

export function drawMap(ctx, { axis, slice, height, cells }, colours) {
  const { left, right, top, foot } = MAP;
  ctx.fillStyle = colours.wall;
  ctx.fillRect(0, 0, MAP.width, MAP.height);
  // Each cell lies round the spot it stands for, so the outermost stick out by half and are cut off.
  const [wide, high] = [(right - left) / (COLUMNS - 1), (foot - top) / ROWS];
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, foot - top);
  ctx.clip();
  cells.forEach((turns, i) => turns.forEach((turn, row) => {
    const { down, strength } = shade(turn);
    ctx.fillStyle = mix(down ? colours.butter : colours.safe, colours.wall, strength);
    ctx.fillRect(left + (i - 0.5) * wide, foot - (row + 1.5) * high, wide + 0.5, row ? high + 0.5 : 2 * high);
  }));
  ctx.restore();

  ctx.fillStyle = colours.words;
  ctx.strokeStyle = colours.words;
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  const [from, to] = AXES[axis](slice).map((value) => value * 100);
  for (let tick = Math.ceil(from / TICKS[axis]) * TICKS[axis]; tick <= to + 1e-9; tick += TICKS[axis]) {
    ctx.fillText(String(tick), onMap(axis, slice, tick / 100, 0)[0], foot + 26);
  }
  ctx.fillText(TITLES[axis], (left + right) / 2, foot + 56);
  ctx.textAlign = 'right';
  for (let tick = 0; tick <= TALLEST; tick += 1) ctx.fillText(`${tick} m`, left - 10, onMap(axis, slice, from / 100, tick)[1] + 7);

  // Where the sliders are now.
  const [x, y] = onMap(axis, slice, slice[axis], height);
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, 2 * Math.PI);
  ctx.fillStyle = colours.knob;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = colours.wall;
  ctx.stroke();
}
