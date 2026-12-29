// A picture drawn long and lying flat, which from one place seems to stand upright on the desk.
// It would stand across the line x = y = 0, 8 cm wide, for an eye this far in front of it.
import { RISE, eyeAt } from './optics.js';

export const CARD = 8;
export const AWAY = 50;
export const STANDS = CARD * RISE;

// The spot on the desk behind (u, v) of the standing picture, for an eye `high` above the desk.
export function lay(u, v, high) {
  const z = v * CARD;
  const past = high / (high - z);
  return [(u - 0.5) * CARD * past, AWAY * (past - 1)];
}

export const lengthOf = (high) => lay(0.5, RISE, high)[1];
export const endOf = (high) => CARD * (lay(1, RISE, high)[0] / (CARD / 2));

// The corners of the paper, cut so that it covers just what the standing picture would.
export const corners = (high) => [[0, 0], [1, 0], [1, RISE], [0, RISE]].map(([u, v]) => lay(u, v, high));

// Where to look, and how much to take in, to have the whole paper in a picture of this shape.
export function framing(viewer, high, camera, width, height) {
  const aim = [...lay(0.5, RISE / 2, high), 0];
  const trial = camera(eyeAt(viewer), { aim, across: CARD }, width, height);
  let most = 0;
  for (const corner of corners(high)) {
    const [x, y] = trial.place([...corner, 0]);
    most = Math.max(most, Math.abs(x / width - 0.5), Math.abs(y / height - 0.5));
  }
  return { aim, across: CARD * most * 2.25 };
}
