// A round sheet folded into a wedge, and what the wedge becomes when it is opened.
//
// The tip of the wedge is the centre of the sheet, at the origin. Fold A lies along
// the x axis and fold B at an angle of pi / arms; the rim is an arc of radius R.

import { area } from './cut.js';

export const R = 1000;
const RIM_STEP = Math.PI / 96;

export const wedgeAngle = (arms) => Math.PI / arms;
export const layers = (arms) => 2 * arms;

export function wedge(arms) {
  const angle = wedgeAngle(arms);
  const steps = Math.round(angle / RIM_STEP);
  const loop = [{ x: 0, y: 0, side: 'A' }];
  for (let i = 0; i <= steps; i++) {
    const turn = (angle * i) / steps;
    loop.push({ x: R * Math.cos(turn), y: R * Math.sin(turn), side: i < steps ? 'rim' : 'B' });
  }
  return { loops: [loop], slits: [] };
}

// Which folds a piece still has paper on.
export function folds(piece) {
  const has = (side) => piece.loops.some((loop) => loop.some((p) => p.side === side));
  return { A: has('A'), B: has('B') };
}

// A fold joins two layers. With both folds the layers join all the way round, with
// one they join in pairs, and with neither every layer is on its own.
export function copies(piece, arms) {
  const { A, B } = folds(piece);
  if (A && B) return 1;
  return A || B ? arms : 2 * arms;
}

// Layer k lies between k and k + 1 wedge angles; every other one is a mirror image.
export function place(p, k, arms) {
  const angle = wedgeAngle(arms);
  const [cos, sin] = k % 2
    ? [Math.cos((k + 1) * angle), Math.sin((k + 1) * angle)]
    : [Math.cos(k * angle), Math.sin(k * angle)];
  const y = k % 2 ? -p.y : p.y;
  return { x: p.x * cos - y * sin, y: p.x * sin + y * cos };
}

// The outlines of an opened piece: edges on folds vanish and the rest join up across
// them. Anticlockwise loops are separate pieces, clockwise ones are holes.
export function open(piece, arms) {
  const next = new Map();
  const spots = new Map();
  for (let k = 0; k < 2 * arms; k++) {
    // A point on a fold is shared with the neighbouring layer across that fold.
    const rays = k % 2 ? { A: k + 1, B: k } : { A: k, B: k + 1 };
    piece.loops.forEach((loop, l) => {
      const name = loop.map((p, i) => {
        const before = loop[(i + loop.length - 1) % loop.length].side;
        const fold = [p.side, before].find((side) => side === 'A' || side === 'B');
        const id = `${l}:${i}:${fold ? `ray${rays[fold] % (2 * arms)}` : `layer${k}`}`;
        spots.set(id, place(p, k, arms));
        return id;
      });
      loop.forEach((p, i) => {
        if (p.side === 'A' || p.side === 'B') return;
        const ends = [name[i], name[(i + 1) % loop.length]];
        const [from, to] = k % 2 ? ends.reverse() : ends;
        next.set(from, to);
      });
    });
  }
  const loops = [];
  while (next.size) {
    const loop = [];
    let [id] = next.keys();
    while (next.has(id)) {
      loop.push(spots.get(id));
      const to = next.get(id);
      next.delete(id);
      id = to;
    }
    loops.push(loop);
  }
  return loops;
}

export function count(loops) {
  const pieces = loops.filter((loop) => area(loop) > 0).length;
  return { pieces, holes: loops.length - pieces };
}
