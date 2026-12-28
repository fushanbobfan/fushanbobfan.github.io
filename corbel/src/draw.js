// The picture of a stack on the edge of a table.
import { DROP, THICK } from './fall.js';
import { ROWS, furthest } from './pile.js';

export const SCENE = { width: 1000, height: 500, edge: 390, floor: 478 };

export const COLOURS = {
  light: {
    air: '#eef1ec', table: '#8b7a66', top: '#6d5e4d', floor: '#c9c6ba', brick: '#c4623f', other: '#d37a52',
    joint: '#6f2f1b', chosen: '#f2c14e', line: '#5c6a66', ink: '#24302d', safe: '#12664f', tight: '#24302d', over: '#b3122e',
  },
  dark: {
    air: '#161d1c', table: '#5f5345', top: '#8b7a66', floor: '#33403d', brick: '#b45a3a', other: '#c4714c',
    joint: '#2b120a', chosen: '#f2c14e', line: '#8da09b', ink: '#e7ece9', safe: '#8fe0c4', tight: '#ffffff', over: '#ff8093',
  },
};

// Pixels to a brick length: as large as the height of the stack allows.
export const scaleFor = (rows) => Math.min(150, (SCENE.floor - 46) / (DROP + rows * THICK));

export function placing(rows) {
  const scale = scaleFor(rows);
  return {
    scale,
    px: (x) => SCENE.edge + x * scale,
    py: (y) => SCENE.floor - (y + DROP) * scale,
    x: (px) => (px - SCENE.edge) / scale,
    y: (py) => (SCENE.floor - py) / scale - DROP,
  };
}

// The height of the middle of brick k from the top.
export const heightOf = (k, rows) => (rows - k - 0.5) * THICK;

// The brick at a point of the picture, or -1. The rows are thin, so a near miss counts.
export function brickAt(xs, px, py) {
  const place = placing(xs.length);
  const k = Math.ceil(xs.length - place.y(py) / THICK) - 1;
  const row = Math.min(xs.length - 1, Math.max(0, k));
  if (Math.abs(row - k) > 1) return -1;
  return Math.abs(place.x(px) - xs[row]) <= 0.55 ? row : -1;
}

export function drawGround(ctx, place, colours) {
  ctx.fillStyle = colours.air;
  ctx.fillRect(0, 0, SCENE.width, SCENE.height);
  ctx.fillStyle = colours.floor;
  ctx.fillRect(0, SCENE.floor, SCENE.width, SCENE.height - SCENE.floor);
  ctx.fillStyle = colours.table;
  ctx.fillRect(0, place.py(0), SCENE.edge, SCENE.floor - place.py(0));
  ctx.fillStyle = colours.top;
  ctx.fillRect(0, place.py(0), SCENE.edge, 7);
}

export function drawBrick(ctx, place, { x, y, angle = 0 }, fill, colours) {
  const [w, h] = [place.scale, THICK * place.scale];
  ctx.save();
  ctx.translate(place.px(x), place.py(y));
  ctx.rotate(-angle);
  ctx.fillStyle = fill;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = colours.joint;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-w / 2 + 0.75, -h / 2 + 0.75, w - 1.5, h - 1.5);
  ctx.restore();
}

const line = (ctx, x0, y0, x1, y1) => {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
};

// The distance from the edge of the table to the furthest brick.
export function drawReach(ctx, place, reach, top, colours, print = 1) {
  if (reach <= 0) return;
  const y = place.py(top) - 20;
  const [from, to] = [place.px(0), place.px(reach)];
  ctx.strokeStyle = colours.line;
  ctx.fillStyle = colours.ink;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  line(ctx, from, y - 7, from, place.py(0));
  ctx.setLineDash([]);
  line(ctx, to, y - 7, to, y + 7);
  line(ctx, from, y, to, y);
  ctx.font = `600 ${17 * print}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(reach.toFixed(2), to + 10, y);
}

// Where the weight above each seam acts. A dot over an edge has nothing to spare.
export function drawWeights(ctx, place, found, chosen, colours) {
  const rows = found.length;
  found.forEach(({ weight, spare }, k) => {
    const y = (rows - k - 1) * THICK;
    ctx.fillStyle = spare < -1e-9 ? colours.over : spare < 0.02 ? colours.tight : colours.safe;
    ctx.strokeStyle = colours.air;
    ctx.lineWidth = 2;
    if (k === chosen) {
      // Hang a plumb line from the middle of everything above.
      ctx.save();
      ctx.strokeStyle = colours.ink;
      line(ctx, place.px(weight), place.py((rows - (k + 1) / 2) * THICK), place.px(weight), place.py(y));
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(place.px(weight), place.py(y), k === chosen ? 7 : 4.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  });
}

// `print` enlarges the lettering on a small screen.
export function drawStack(ctx, { xs, found, reach, chosen, print = 1 }, colours) {
  const rows = xs.length;
  const place = placing(rows);
  drawGround(ctx, place, colours);
  xs.forEach((x, k) => {
    const fill = k === chosen ? colours.chosen : k % 2 ? colours.other : colours.brick;
    drawBrick(ctx, place, { x, y: heightOf(k, rows) }, fill, colours);
  });
  drawReach(ctx, place, reach, rows * THICK, colours, print);
  drawWeights(ctx, place, found, chosen, colours);
}

// Every row of a free pile has the same place in the picture, however many there are.
export const YARD = placing(ROWS);

// The brick of a pile at a point of the picture, or -1.
export function pileAt(bricks, px, py) {
  const [x, y] = [YARD.x(px), YARD.y(py) / THICK];
  let best = -1;
  let least = 0.35;
  bricks.forEach((brick, i) => {
    const off = Math.max(Math.abs(x - brick.x) - 0.5, Math.abs(y - brick.row - 0.5) - 0.5, 0);
    if (off < least) [best, least] = [i, off];
  });
  return best;
}

// Where the ends of two bricks meet, their pushes make one dot. `mine` marks the chosen brick's.
function gather(bricks, pushes, chosen) {
  const dots = [];
  for (const { at, over, size } of pushes) {
    if (size < 0.005) continue;
    const { row } = bricks[over];
    const dot = dots.find((other) => other.row === row && Math.abs(other.at - at) < 0.01);
    if (dot) {
      dot.size += size;
      dot.mine ||= over === chosen;
    } else dots.push({ at, row, size, mine: over === chosen });
  }
  return dots;
}

// A pile with the pushes in it: the bigger the dot, the harder the push. `lifted` is where a
// brick in the hand is, if there is one, and `lacks` marks the bricks nothing can hold.
export function drawPile(ctx, { bricks, pushes, lacks, stands, chosen, lifted = null, print = 1 }, colours) {
  drawGround(ctx, YARD, colours);
  bricks.forEach(({ x, row }, i) => {
    const fill = i === chosen ? colours.chosen : row % 2 ? colours.other : colours.brick;
    const y = (row + 0.5) * THICK;
    ctx.globalAlpha = i === chosen && lifted ? 0.45 : 1;
    drawBrick(ctx, YARD, { x, y }, fill, colours);
    ctx.globalAlpha = 1;
    if (!stands && lacks[i] > 0.01) {
      ctx.strokeStyle = colours.over;
      ctx.lineWidth = 4;
      ctx.strokeRect(YARD.px(x - 0.5) + 2, YARD.py(y + THICK / 2) + 2, YARD.scale - 4, THICK * YARD.scale - 4);
    }
  });
  const top = Math.max(0, ...bricks.map(({ row }) => row + 1)) * THICK;
  drawReach(ctx, YARD, furthest(bricks), top, colours, print);
  if (stands) {
    for (const { at, row, size, mine } of gather(bricks, pushes, chosen)) {
      ctx.beginPath();
      ctx.arc(YARD.px(at), YARD.py(row * THICK), 5.5 * Math.sqrt(size), 0, 2 * Math.PI);
      ctx.fillStyle = mine ? colours.safe : colours.tight;
      ctx.fill();
      ctx.strokeStyle = colours.air;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (lifted) drawBrick(ctx, YARD, lifted, colours.chosen, colours);
}

// `rows` gives the row each brick was in, where that is not its place in the list.
export function drawFall(ctx, bodies, chosen, colours, place = placing(bodies.length), rows = [...bodies.keys()]) {
  drawGround(ctx, place, colours);
  bodies.forEach((body, k) => {
    drawBrick(ctx, place, body, k === chosen ? colours.chosen : rows[k] % 2 ? colours.other : colours.brick, colours);
  });
}
