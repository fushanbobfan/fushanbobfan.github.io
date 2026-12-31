// Shapes with corners where you like. Join every corner to the two ends of the arc across from it
// and you get a star whose lines are all one width long. The centres of the arcs, in order, are
// the corners of that star in the order its lines run, so to move a corner is to move a joint in a
// closed chain of equal rods.
import { TURN } from './shape.js';

// Corners closer than this to flat, or to each other, are not allowed.
const LEAST = Math.PI / 90;
const ahead = (from, to) => to - from - TURN * Math.floor((to - from) / TURN);

export function star(turns) {
  const joints = [[0, 0]];
  for (let i = 1; i < turns.length; i += 1) {
    const [x, y] = joints[i - 1];
    const way = i % 2 ? 1 : -1;
    joints.push([x + way * Math.cos(turns[i]), y + way * Math.sin(turns[i])]);
  }
  return joints;
}

const sound = (turns) => {
  const gaps = turns.map((turn, i) => (i + 1 < turns.length ? turns[i + 1] : turns[0] + Math.PI) - turn);
  return gaps.every((gap) => gap >= LEAST - 1e-9);
};

// The directions of a star's lines, or null if its arcs would not go round once in order.
export function turnsOf(joints) {
  const n = joints.length;
  const way = (i) => {
    const [[ax, ay], [bx, by]] = [joints[(i + n - 1) % n], joints[i % n]];
    return Math.atan2(by - ay, bx - ax) + (i % 2 ? 0 : Math.PI);
  };
  const turns = [way(0)];
  for (let i = 1; i < n; i += 1) turns.push(turns[i - 1] + ahead(turns[i - 1], way(i)));
  return sound(turns) ? turns : null;
}

// Where two rods of length 1 from a and b meet, on the side where they met before.
function meet([ax, ay], [bx, by], [ox, oy]) {
  const [dx, dy] = [bx - ax, by - ay];
  const far = Math.hypot(dx, dy);
  if (far > 2 || far < 1e-9) return null;
  const up = Math.sqrt(1 - (far * far) / 4) / far;
  const spots = [1, -1].map((side) => [(ax + bx) / 2 - side * up * dy, (ay + by) / 2 + side * up * dx]);
  const [first, second] = spots.map(([x, y]) => Math.hypot(x - ox, y - oy));
  return first <= second ? spots[0] : spots[1];
}

// Put joint k somewhere; the two next to it follow and the rest stay.
function place(joints, k, spot) {
  const n = joints.length;
  const next = [...joints];
  next[k] = spot;
  for (const side of [1, n - 1]) {
    const joint = meet(spot, joints[(k + 2 * side) % n], joints[(k + side) % n]);
    if (!joint) return null;
    next[(k + side) % n] = joint;
  }
  return turnsOf(next) && next;
}

// Move joint k towards a spot, as far as the shape allows. Three corners cannot move at all.
export function pull(joints, k, [x, y]) {
  if (joints.length < 5) return joints;
  const [fromX, fromY] = joints[k];
  const along = (t) => place(joints, k, [fromX + (x - fromX) * t, fromY + (y - fromY) * t]);
  let best = joints;
  let [low, high] = [0, 1];
  // Go in small steps, so that the rods never swap sides on the way.
  const strides = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / 0.02));
  for (let i = 1; i <= strides; i += 1) {
    const next = along(i / strides);
    if (!next) {
      high = i / strides;
      break;
    }
    [best, low] = [next, i / strides];
  }
  for (let i = 0; low < 1 && i < 12; i += 1) {
    const mid = (low + high) / 2;
    const next = along(mid);
    if (next) [best, low] = [next, mid];
    else high = mid;
  }
  return best;
}

// The last two directions follow from the others, since the star must close.
export function close(first) {
  const [x, y] = first.reduce(([sx, sy], turn, i) => {
    const way = i % 2 ? -1 : 1;
    return [sx + way * Math.cos(turn), sy + way * Math.sin(turn)];
  }, [0, 0]);
  const half = Math.asin(Math.min(1, Math.hypot(x, y) / 2));
  const last = first.at(-1);
  const before = last + ahead(last, Math.atan2(y, x) + Math.PI / 2 - half);
  const turns = [...first, before, before + 2 * half];
  return Math.hypot(x, y) <= 2 && sound(turns) ? turns : null;
}

export function shuffle(turns, random = Math.random) {
  let joints = star(turns);
  for (let i = 0; i < 3 * joints.length; i += 1) {
    const [x, y] = joints[i % joints.length];
    joints = pull(joints, i % joints.length, [x + 0.3 * (random() - 0.5), y + 0.3 * (random() - 0.5)]);
  }
  return turnsOf(joints);
}
