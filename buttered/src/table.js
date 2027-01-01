// The picture of many breakfasts: every slice as it lies, and the share on its butter by height.
import { MANY } from './breakfasts.js';
import { ROWS, TALLEST, heightOf } from './map.js';

export const TABLE = { width: 1000, height: 400, slices: { x: 22, y: 30, step: 27, across: 20, size: 21 }, graph: { left: 660, right: 975, top: 30, foot: 330 } };

export const onGraph = (height, share) => {
  const { left, right, top, foot } = TABLE.graph;
  return [left + (height / TALLEST) * (right - left), foot - share * (foot - top)];
};

export function drawTable(ctx, { sides, curve, row, height }, colours) {
  ctx.fillStyle = colours.wall;
  ctx.fillRect(0, 0, TABLE.width, TABLE.height);
  const { x, y, step, across, size } = TABLE.slices;
  ctx.fillStyle = colours.floor;
  ctx.fillRect(x - 10, y - 10, across * step + 14, (MANY / across) * step + 14);
  sides.forEach((side, i) => {
    const [px, py] = [x + (i % across) * step, y + Math.floor(i / across) * step];
    ctx.fillStyle = colours.crust;
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = side[row] ? colours.butter : colours.safe;
    ctx.fillRect(px + 2, py + 2, size - 4, size - 4);
  });
  ctx.fillStyle = colours.words;
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('yellow: landed on its butter', x - 10, 330);
  ctx.fillText('blue: saved', x - 10, 358);

  const { left, right, top, foot } = TABLE.graph;
  // Yellow up to the share that lands on its butter, blue above it.
  const wide = (right - left) / ROWS;
  curve.forEach((share, i) => {
    const [, level] = onGraph(0, share);
    ctx.fillStyle = colours.safe;
    ctx.fillRect(left + i * wide, top, wide + 0.5, level - top);
    ctx.fillStyle = colours.butter;
    ctx.fillRect(left + i * wide, level, wide + 0.5, foot - level);
  });
  ctx.fillStyle = colours.words;
  ctx.strokeStyle = colours.tile;
  ctx.lineWidth = 2;
  ctx.textAlign = 'right';
  for (const share of [0, 0.5, 1]) {
    const [, level] = onGraph(0, share);
    ctx.beginPath();
    ctx.moveTo(left, level);
    ctx.lineTo(right, level);
    ctx.stroke();
    ctx.fillText(`${share * 100}%`, left - 8, level + 7);
  }
  ctx.textAlign = 'center';
  for (const tick of [0, 1, 2, 3]) ctx.fillText(tick ? `${tick} m` : '0', onGraph(tick, 0)[0], foot + 26);
  ctx.fillText('butter down, by table height', (left + right) / 2, foot + 56);

  ctx.fillStyle = colours.knob;
  ctx.beginPath();
  ctx.arc(...onGraph(height, curve[row]), 9, 0, 2 * Math.PI);
  ctx.fill();
}
