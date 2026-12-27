// The cart on its road, and the small pictures on the buttons.
import { N, STEP, TURN, radiusAt, rimLengths, wrap } from './wheel.js';
import { depthAt, turnAt } from './road.js';
import { TOUCH, cutAt } from './clearance.js';

// The axles are not a whole number of sides apart for any wheel, or both ends of the cart
// would rise and fall together on flat ground. Flat ground lies low enough for the glass to fit.
export const SCENE = { width: 1000, height: 400, scale: 88, axle: 172, base: 4.45, level: 286 };

export const COLOURS = {
  light: {
    sky: '#e7eeef', ground: '#56656b', bandA: '#f4f1e8', bandB: '#1f2a2f', wheel: '#dc8a35', hub: '#1f2a2f',
    line: '#7d8d92', foot: '#0b6a8a', frame: '#1f2a2f', water: '#3b9cc0', glass: '#ffffff', hit: '#c21f3a',
  },
  dark: {
    sky: '#182024', ground: '#4b5a60', bandA: '#f0ebdd', bandB: '#0b0f11', wheel: '#d98a3b', hub: '#0b0f11',
    line: '#75868c', foot: '#7fd0ec', frame: '#dfe7e9', water: '#4aa9cc', glass: '#2c383d', hit: '#ff6078',
  },
};

// A wheel with a far-off end is drawn smaller, so that it and the glass stay in the picture.
const LONG = 1.45;
export const scaleFor = (wheel, usual = SCENE.scale) => usual * Math.min(1, LONG / Math.max(...wheel));

// Equal lengths of rim, painted in turn; the road is painted to match.
const BANDS = 24;
const banding = new WeakMap();
function bandOf(wheel) {
  if (!banding.has(wheel)) {
    const along = rimLengths(wheel);
    banding.set(wheel, Uint8Array.from({ length: N }, (_, i) => Math.floor((along[i] / along[N]) * BANDS + 1e-6)));
  }
  return banding.get(wheel);
}

// The angle from straight below the axle to the lowest point of the rim.
export function lowest(wheel, turn) {
  // Look at whole samples, where the corners are.
  const lead = Math.ceil(turn / STEP - 1e-6) * STEP - turn;
  let best = 0;
  let most = -Infinity;
  for (let k = -N / 4; k <= N / 4; k += 1) {
    const angle = k * STEP + lead;
    const down = radiusAt(wheel, turn + angle) * Math.cos(angle);
    if (down > most + 1e-9) [best, most] = [angle, down];
  }
  return best;
}

// A point of the rim, seen from the axle: `angle` past the one straight below, y downwards.
const rim = (wheel, turn, angle) => {
  const r = radiusAt(wheel, turn + angle);
  return [r * Math.sin(angle), r * Math.cos(angle)];
};

function traceWheel(ctx, wheel, turn, x, y, scale) {
  ctx.beginPath();
  // Start on a sample, so that corners stay sharp.
  const first = Math.ceil(turn / STEP);
  for (let i = 0; i < N; i += 2) {
    const [dx, dy] = rim(wheel, turn, (first + i) * STEP - turn);
    ctx.lineTo(x + dx * scale, y + dy * scale);
  }
  ctx.closePath();
}

function drawWheel(ctx, wheel, turn, x, y, scale, colours) {
  traceWheel(ctx, wheel, turn, x, y, scale);
  ctx.fillStyle = colours.wheel;
  ctx.fill();
  const bands = bandOf(wheel);
  ctx.lineCap = 'butt';
  ctx.save();
  // Keep the paint inside the rim, so that the wheel is drawn no bigger than it is.
  ctx.clip();
  ctx.lineWidth = 12;
  for (let i = 0; i < N;) {
    ctx.beginPath();
    const band = bands[i];
    const from = i;
    while (i < N && bands[i] === band) i += 1;
    for (let k = from; k <= i; k += 1) {
      const [dx, dy] = rim(wheel, turn, k * STEP - turn);
      ctx.lineTo(x + dx * scale, y + dy * scale);
    }
    ctx.strokeStyle = band % 2 ? colours.bandA : colours.bandB;
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = colours.hub;
  ctx.lineWidth = 2;
  for (let spoke = 0; spoke < 4; spoke += 1) {
    const [dx, dy] = rim(wheel, turn, (spoke * TURN) / 4 - turn);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * scale, y + dy * scale);
    ctx.stroke();
  }
}

// Every sample of the road between two distances, with corners where they belong.
export function stretch(road, from, to) {
  const points = [{ x: from, depth: depthAt(road, from), i: Math.floor(turnAt(road, from) / STEP) }];
  for (let i = points[0].i + 1; ; i += 1) {
    const x = Math.floor(i / N) * road.length + road.x[wrap(i)];
    if (x >= to) break;
    points.push({ x, depth: road.depth[wrap(i)], i });
  }
  points.push({ x: to, depth: depthAt(road, to), i: Math.floor(turnAt(road, to) / STEP) });
  return points;
}

function drawGlass(ctx, x, y, tilt, colours) {
  const [half, tall] = [15, 46];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.moveTo(-half, -tall);
  ctx.lineTo(-half + 3, 0);
  ctx.lineTo(half - 3, 0);
  ctx.lineTo(half, -tall);
  ctx.closePath();
  ctx.fillStyle = colours.glass;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // The water stays level whatever the glass does.
  ctx.translate(0, -tall * 0.7);
  ctx.rotate(-tilt);
  ctx.fillStyle = colours.water;
  ctx.fillRect(-60, 0, 120, 90);
  ctx.restore();
  ctx.strokeStyle = colours.frame;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// `road` is the ground the wheel is on. On flat ground its depth is the axle's height.
export function drawScene(ctx, { wheel, road, flat, distance, collides }, colours) {
  const { width, height, axle, base, level } = SCENE;
  const scale = scaleFor(wheel);
  const left = width / 2 - (base / 2) * scale;
  const sx = (x) => left + (x - distance) * scale;
  const line = stretch(road, distance - left / scale - 0.1, distance + (width - left) / scale + 0.1);

  ctx.fillStyle = colours.sky;
  ctx.fillRect(0, 0, width, height);

  const ground = () => {
    ctx.beginPath();
    ctx.moveTo(-20, height + 20);
    if (flat) {
      ctx.lineTo(-20, level);
      ctx.lineTo(width + 20, level);
    } else {
      for (const p of line) ctx.lineTo(sx(p.x), axle + p.depth * scale);
    }
    ctx.lineTo(width + 20, height + 20);
    ctx.closePath();
  };
  ground();
  ctx.fillStyle = colours.ground;
  ctx.fill();

  if (!flat) {
    const bands = bandOf(wheel);
    ctx.save();
    ctx.clip();
    ctx.lineWidth = 12;
    for (let k = 0; k < line.length - 1;) {
      const band = bands[wrap(line[k].i)];
      ctx.beginPath();
      ctx.moveTo(sx(line[k].x), axle + line[k].depth * scale);
      while (k < line.length - 1 && bands[wrap(line[k].i)] === band) {
        k += 1;
        ctx.lineTo(sx(line[k].x), axle + line[k].depth * scale);
      }
      ctx.strokeStyle = band % 2 ? colours.bandA : colours.bandB;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Where the axles go.
  ctx.beginPath();
  for (const p of line) ctx.lineTo(sx(p.x), flat ? level - p.depth * scale : axle);
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = colours.line;
  ctx.stroke();
  ctx.setLineDash([]);

  const axles = [distance, distance + base].map((x) => {
    const turn = turnAt(road, x);
    return { distance: x, x: sx(x), y: flat ? level - radiusAt(road.depth, turn) * scale : axle, turn };
  });
  for (const at of axles) {
    drawWheel(ctx, wheel, at.turn, at.x, at.y, scale, colours);
    if (collides && !flat) {
      ctx.save();
      ground();
      ctx.clip();
      traceWheel(ctx, wheel, at.turn, at.x, at.y, scale);
      ctx.fillStyle = colours.hit;
      ctx.fill();
      ctx.restore();
    }
    const [dx, dy] = rim(wheel, at.turn, flat ? lowest(wheel, at.turn) : 0);
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x + dx * scale, at.y + dy * scale);
    ctx.lineWidth = 4;
    ctx.strokeStyle = colours.foot;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(at.x + dx * scale, at.y + dy * scale, 6, 0, TURN);
    ctx.fillStyle = colours.foot;
    ctx.fill();
  }

  if (collides && !flat) {
    // An overlap can be a few pixels wide, so ring it.
    for (const at of axles) {
      const { depth, angle } = cutAt(wheel, road, at.distance, at.turn);
      if (depth < TOUCH) continue;
      const [dx, dy] = rim(wheel, at.turn, angle);
      ctx.beginPath();
      ctx.arc(at.x + dx * scale, at.y + dy * scale, 17, 0, TURN);
      ctx.strokeStyle = colours.hit;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }

  const [back, front] = axles;
  const tilt = Math.atan2(front.y - back.y, front.x - back.x);
  const middle = { x: (back.x + front.x) / 2, y: (back.y + front.y) / 2 };
  const up = 96;
  const top = { x: middle.x + up * Math.sin(tilt), y: middle.y - up * Math.cos(tilt) };
  ctx.strokeStyle = colours.frame;
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(back.x, back.y);
  ctx.lineTo(front.x, front.y);
  ctx.moveTo(middle.x, middle.y);
  ctx.lineTo(top.x, top.y);
  ctx.moveTo(top.x - 30 * Math.cos(tilt), top.y - 30 * Math.sin(tilt));
  ctx.lineTo(top.x + 30 * Math.cos(tilt), top.y + 30 * Math.sin(tilt));
  ctx.stroke();
  for (const at of axles) {
    ctx.beginPath();
    ctx.arc(at.x, at.y, 8, 0, TURN);
    ctx.fillStyle = colours.frame;
    ctx.fill();
  }
  drawGlass(ctx, top.x + 3.5 * Math.sin(tilt), top.y - 3.5 * Math.cos(tilt), tilt, colours);
}

// The wheel being drawn, square on, with the ends of its spokes to pull.
export const BENCH = { size: 360, scale: 100 };

export function drawBench(ctx, wheel, spokes, chosen, colours) {
  const { size, scale } = BENCH;
  const middle = size / 2;
  ctx.fillStyle = colours.sky;
  ctx.fillRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(middle, middle, scale, 0, TURN);
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = colours.line;
  ctx.stroke();
  ctx.setLineDash([]);
  traceWheel(ctx, wheel, 0, middle, middle, scale);
  ctx.fillStyle = colours.wheel;
  ctx.fill();
  spokes.forEach((length, k) => {
    const angle = (k * TURN) / spokes.length;
    const [x, y] = [middle + length * scale * Math.sin(angle), middle + length * scale * Math.cos(angle)];
    ctx.beginPath();
    ctx.moveTo(middle, middle);
    ctx.lineTo(x, y);
    ctx.lineWidth = k === chosen ? 4 : 1;
    ctx.strokeStyle = k === chosen ? colours.foot : colours.hub;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, k === chosen ? 7 : 4, 0, TURN);
    ctx.fillStyle = k === chosen ? colours.foot : colours.hub;
    ctx.fill();
  });
}

// Where a place on the bench lies, seen from the axle.
export function onBench(x, y) {
  const [across, down] = [(x - BENCH.size / 2) / BENCH.scale, (y - BENCH.size / 2) / BENCH.scale];
  return { angle: Math.atan2(across, down), radius: Math.hypot(across, down) };
}

// A small picture of a wheel standing on its own road.
export function thumbnail(wheel, road, wide = 120) {
  const [tall, axle] = [84, 38];
  const scale = scaleFor(wheel, 24);
  const reach = wide / 2 / scale;
  const at = (x, y) => `${(wide / 2 + x * scale).toFixed(1)} ${(axle + y * scale).toFixed(1)}`;
  const shape = [];
  for (let i = 0; i < N; i += 6) shape.push(at(...rim(wheel, 0, i * STEP)));
  const top = stretch(road, -reach, reach).filter((p, k, all) => k === all.length - 1 || k === 0 || p.i % 6 === 0);
  return `<svg viewBox="0 0 ${wide} ${tall}" aria-hidden="true">`
    + `<path class="road" d="M0 ${tall}L${top.map((p) => at(p.x, p.depth)).join('L')}L${wide} ${tall}Z"/>`
    + `<path class="wheel" d="M${shape.join('L')}Z"/><circle cx="${wide / 2}" cy="${axle}" r="2.5"/></svg>`;
}
