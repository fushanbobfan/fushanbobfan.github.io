// Convex shapes written as arcs in order of the direction their edge faces. An arc of radius 0 is
// a corner; where one arc ends away from the start of the next, a straight side joins them.
// Lengths are in widths of the shape, angles in radians, anticlockwise.
export const TURN = 2 * Math.PI;
const wrap = (angle) => angle - TURN * Math.floor(angle / TURN);

export const pointOn = ({ x, y, r }, angle) => [x + r * Math.cos(angle), y + r * Math.sin(angle)];

function finish(arcs) {
  let length = 0;
  let area = 0;
  const parts = arcs.map((arc, i) => {
    const start = length;
    length += arc.r * (arc.to - arc.from);
    const end = pointOn(arc, arc.to);
    const next = pointOn(arcs[(i + 1) % arcs.length], arc.to);
    const side = Math.hypot(next[0] - end[0], next[1] - end[1]);
    length += side;
    // Half of the distance to the edge from the origin, summed along the edge.
    const swing = arc.x * (Math.sin(arc.to) - Math.sin(arc.from)) - arc.y * (Math.cos(arc.to) - Math.cos(arc.from));
    area += (arc.r * (swing + arc.r * (arc.to - arc.from)) + side * (next[0] * Math.cos(arc.to) + next[1] * Math.sin(arc.to))) / 2;
    return { ...arc, start };
  });
  return { arcs: parts, length, area };
}

// Equal widths everywhere ask only this: arcs that face opposite ways share a centre, and their
// radii add up to the width. So half a turn of arcs settles the rest. `turns` are the directions,
// an odd number of them within half a turn, where the radius changes between 1 - round and round.
export function evenShape(turns, round = 0) {
  const n = turns.length;
  const radius = (i) => (i % 2 ? round : 1 - round);
  const at = (i) => turns[i % n] + Math.PI * Math.floor(i / n);
  const arcs = [{ x: 0, y: 0, r: radius(0), from: at(0), to: at(1) }];
  for (let i = 1; i < 2 * n; i += 1) {
    const last = arcs[i - 1];
    const change = last.r - radius(i);
    arcs.push({ x: last.x + change * Math.cos(at(i)), y: last.y + change * Math.sin(at(i)), r: radius(i), from: at(i), to: at(i + 1) });
  }
  // Evenly spread corners come back to where they were once each has taken the place of the next.
  const same = arcs.every(({ from, to }) => Math.abs(to - from - Math.PI / n) < 1e-6);
  return { ...centred(finish(arcs)), again: same ? TURN / n : TURN };
}

// As many corners as asked, evenly spread, with one on top.
export const evenTurns = (corners) => Array.from({ length: corners }, (_, i) => Math.PI / 2 + ((i - 1.5) * Math.PI) / corners);
export const regular = (corners, round = 0) => evenShape(evenTurns(corners), round);

export const square = () => finish([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y], i) => (
  { x: x / 2, y: y / 2, r: 0, from: (i * Math.PI) / 2, to: ((i + 1) * Math.PI) / 2 }
)));

// The arc that faces a way, and how many whole turns lie before it.
export function facing(shape, angle) {
  const first = shape.arcs[0].from;
  const laps = Math.floor((angle - first) / TURN);
  const within = first + wrap(angle - first);
  const arc = shape.arcs.find(({ to }) => within < to) ?? shape.arcs.at(-1);
  return { arc, within, laps };
}

export const edge = (shape, angle) => pointOn(facing(shape, angle).arc, angle);

// How far the shape reaches from the origin in a direction.
export function reach(shape, angle) {
  const { arc } = facing(shape, angle);
  return arc.x * Math.cos(angle) + arc.y * Math.sin(angle) + arc.r;
}

export const width = (shape, angle) => reach(shape, angle) + reach(shape, angle + Math.PI);

// Length of the edge passed while the way it faces turns up to an angle.
export function along(shape, angle) {
  const { arc, within, laps } = facing(shape, angle);
  return laps * shape.length + arc.start + arc.r * (within - arc.from);
}

// The edge as a closed string of points.
export function outline(shape, step = Math.PI / 90) {
  return shape.arcs.flatMap((arc) => {
    if (arc.r < 1e-9) return [pointOn(arc, arc.from)];
    const pieces = Math.max(1, Math.ceil((arc.to - arc.from) / step));
    return Array.from({ length: pieces + 1 }, (_, i) => pointOn(arc, arc.from + ((arc.to - arc.from) * i) / pieces));
  });
}

export function middle(points) {
  let [area, x, y] = [0, 0, 0];
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    const cross = ax * by - bx * ay;
    area += cross;
    x += (ax + bx) * cross;
    y += (ay + by) * cross;
  });
  return [x / (3 * area), y / (3 * area)];
}

function centred(shape) {
  const [x, y] = middle(outline(shape, Math.PI / 720));
  return { ...shape, arcs: shape.arcs.map((arc) => ({ ...arc, x: arc.x - x, y: arc.y - y })) };
}
