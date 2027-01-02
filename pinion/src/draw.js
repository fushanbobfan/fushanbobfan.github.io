import { outline } from './gear.js';
import { rest } from './mesh.js';

export const SCENE = { width: 1000, height: 420, wheels: 590, margin: 14, lens: { x: 796, y: 210, r: 190, mm: 46 } };
export const GRAPH = { width: 1000, height: 230, left: 104, right: 980, top: 16, bottom: 196, low: 0.4, high: 2, teeth: 3 };

export const COLOURS = {
  light: { ground: '#e4e8ec', lens: '#f3f5f7', left: '#c79a3b', leftEdge: '#6e4f10', right: '#7f99ad', rightEdge: '#2f4657', hole: '#e4e8ec', touch: '#c5321c', string: '#237a4b', grid: '#b9c4cc', words: '#26323a' },
  dark: { ground: '#1b2228', lens: '#242d34', left: '#a87f2c', leftEdge: '#f0cf85', right: '#58748a', rightEdge: '#bcd3e3', hole: '#1b2228', touch: '#ff7a5f', string: '#6fd39b', grid: '#45525c', words: '#e5ebef' },
};

// Where the wheels stand in the left part of the picture, in pixels and pixels to a millimetre.
export function layout({ left, right, distance }) {
  const { height, wheels, margin } = SCENE;
  const wide = left.tip + distance + right.tip;
  const scale = Math.min((wheels - 2 * margin) / wide, (height - 2 * margin) / (2 * Math.max(left.tip, right.tip)));
  return { scale, x: (wheels - wide * scale) / 2 + left.tip * scale, y: height / 2 };
}

// The corners of a whole wheel in millimetres, y up. The right wheel is seen in a mirror.
export function rim(wheel, turned, centre = 0, mirror = false) {
  const points = [];
  for (let i = 0; i < wheel.teeth; i += 1) {
    for (const [r, a] of outline(wheel)) {
      const angle = turned + i * wheel.step + a;
      points.push([centre + (mirror ? -1 : 1) * r * Math.cos(angle), r * Math.sin(angle)]);
    }
  }
  return points;
}

function trace(ctx, points, close) {
  ctx.beginPath();
  points.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (close) ctx.closePath();
}

const dot = (ctx, [x, y], r) => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
};

function wheels(ctx, mesh, turned, pushed, to, scale, colours) {
  const { left, right, distance } = mesh;
  for (const [wheel, angle, centre, mirror, fill, edge] of [
    [left, turned, 0, false, colours.left, colours.leftEdge],
    [right, pushed + right.step / 2, distance, true, colours.right, colours.rightEdge],
  ]) {
    trace(ctx, rim(wheel, angle, centre, mirror).map(to), true);
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    const at = (r, a) => to([centre + (mirror ? -1 : 1) * r * Math.cos(a), r * Math.sin(a)]);
    ctx.fillStyle = colours.hole;
    for (let n = 0; n < 5; n += 1) {
      dot(ctx, at(wheel.root * 0.56, angle + (n * 2 * Math.PI) / 5), wheel.root * 0.2 * scale);
      ctx.fill();
      ctx.stroke();
    }
    dot(ctx, at(0, 0), wheel.root * 0.12 * scale);
    ctx.fill();
    ctx.stroke();
    // A mark on one tooth, to follow it round.
    ctx.fillStyle = edge;
    dot(ctx, at(wheel.root * 0.88, angle), Math.max(3, 2.5 * scale));
    ctx.fill();
  }
}

// The two drums inside curved teeth, and the string that crosses from one to the other.
export function drums({ left, right, distance }) {
  const lean = Math.acos((left.base + right.base) / distance);
  const end = (centre, r) => [centre + r * Math.cos(lean), -r * Math.sin(lean)];
  return { from: end(0, left.base), to: end(distance, -right.base) };
}

const touchAt = ({ r, angle }) => [r * Math.cos(angle), r * Math.sin(angle)];

export function drawWheels(ctx, { mesh, turned, turns }, colours) {
  const { width, height, lens } = SCENE;
  const { pushed, touching } = rest(mesh, turned);
  const { left, right, distance } = mesh;
  const place = layout(mesh);
  ctx.fillStyle = colours.ground;
  ctx.fillRect(0, 0, width, height);

  const paint = (to, scale, big) => {
    wheels(ctx, mesh, turned, pushed, to, scale, colours);
    ctx.strokeStyle = colours.string;
    ctx.lineWidth = big ? 3 : 2;
    if (left.shape === 'curved') {
      const { from, to: end } = drums(mesh);
      for (const [centre, r] of [[0, left.base], [distance, right.base]]) {
        dot(ctx, to([centre, 0]), r * scale);
        ctx.stroke();
      }
      trace(ctx, [from, end].map(to), false);
      ctx.stroke();
    }
    ctx.fillStyle = colours.touch;
    if (big) {
      for (const { pair } of turns) {
        dot(ctx, to(touchAt(pair)), 2);
        ctx.fill();
      }
    }
    for (const pair of touching) {
      dot(ctx, to(touchAt(pair)), big ? 8 : 4);
      ctx.fill();
    }
  };
  paint(([x, y]) => [place.x + x * place.scale, place.y - y * place.scale], place.scale, false);

  // A closer look at the teeth that touch.
  ctx.save();
  dot(ctx, [lens.x, lens.y], lens.r);
  ctx.fillStyle = colours.lens;
  ctx.fill();
  ctx.clip();
  const scale = (2 * lens.r) / lens.mm;
  const middle = (left.tip + distance - right.tip) / 2;
  paint(([x, y]) => [lens.x + (x - middle) * scale, lens.y - y * scale], scale, true);
  ctx.restore();
  dot(ctx, [lens.x, lens.y], lens.r);
  ctx.strokeStyle = colours.words;
  ctx.lineWidth = 3;
  ctx.stroke();
}

export const speedY = (speed) => {
  const { top, bottom, low, high } = GRAPH;
  const share = Math.log(speed / low) / Math.log(high / low);
  return bottom - (bottom - top) * Math.min(1, Math.max(0, share));
};

// The speed of the right wheel while three teeth go by, and where the wheels are now.
export function drawGraph(ctx, { mesh, turned, turns }, colours) {
  const { width, height, left, right, top, bottom, teeth } = GRAPH;
  const { step } = mesh.left;
  ctx.fillStyle = colours.ground;
  ctx.fillRect(0, 0, width, height);
  ctx.font = '20px Candara, Optima, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;
  for (const [speed, words] of [[0.5, 'half'], [1, 'average'], [1.5, '1½ times'], [2, 'twice']]) {
    ctx.strokeStyle = colours.grid;
    trace(ctx, [[left, speedY(speed)], [right, speedY(speed)]], false);
    ctx.stroke();
    ctx.fillStyle = colours.words;
    ctx.textAlign = 'right';
    ctx.fillText(words, left - 10, speedY(speed));
  }
  ctx.textAlign = 'center';
  ctx.fillText('while three teeth go by', (left + right) / 2, height - 16);
  const x = (share) => left + ((right - left) * share) / teeth;
  ctx.strokeStyle = colours.rightEdge;
  ctx.lineWidth = 3;
  const points = [];
  for (let n = 0; n <= teeth * turns.length; n += 1) {
    const { speed } = turns[n % turns.length];
    if (speed !== null) points.push([x(n / turns.length), speedY(speed)]);
  }
  trace(ctx, points, false);
  ctx.stroke();
  const now = (((turned / step) % teeth) + teeth) % teeth;
  ctx.strokeStyle = colours.touch;
  ctx.lineWidth = 2;
  trace(ctx, [[x(now), top], [x(now), bottom]], false);
  ctx.stroke();
}
