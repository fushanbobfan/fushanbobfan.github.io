// A roller between the ground and a plank, turned clockwise by an angle without slipping.
// The ground is y = 0; lengths are in widths of the roller.
import { along, edge, reach } from './shape.js';

const DOWN = -Math.PI / 2;
const across = ([x, y], angle) => x * Math.cos(angle) + y * Math.sin(angle);

// Where the roller's own origin is, and how far the plank has moved.
export function roll(shape, turned) {
  // Turned clockwise, the part of the edge that faced `turned` further round now faces down.
  const [down, up] = [DOWN + turned, DOWN + turned + Math.PI];
  const [foot, head] = [across(edge(shape, down), turned), across(edge(shape, up), turned)];
  const below = along(shape, down) - along(shape, DOWN);
  const above = along(shape, up) - along(shape, DOWN + Math.PI);
  const rest = across(edge(shape, DOWN), 0);
  const start = across(edge(shape, DOWN + Math.PI), 0) - rest;
  const y = reach(shape, down);
  return { x: below - foot + rest, y, top: y + reach(shape, up), plank: below + above + head - foot - start };
}

// A point of the roller, as [x, y] over the ground.
export function carry([x, y], { x: ox, y: oy }, turned) {
  const [c, s] = [Math.cos(turned), Math.sin(turned)];
  return [ox + x * c + y * s, oy + y * c - x * s];
}

// The rollers turn a quarter either way, or the plank would leave them.
export const MOST = Math.PI / 2;

// How far the roller has turned once the plank has moved this far.
export function turnedFor(shape, plank) {
  let [low, high] = [-MOST, MOST];
  for (let i = 0; i < 40; i += 1) {
    const mid = (low + high) / 2;
    if (roll(shape, mid).plank < plank) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

// To and fro by a quarter turn, starting where it stands.
const PERIOD = 7;
export const swing = (seconds, from = 0) => MOST * Math.sin(Math.asin(from / MOST) + (2 * Math.PI * seconds) / PERIOD);
