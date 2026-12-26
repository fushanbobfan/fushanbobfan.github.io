// The packet of paper in hand: what is left of it and what fell at the last snip.

import { cut, inPiece, nearestOn, pieceArea } from './cut.js';
import { wedge } from './sheet.js';

// Scissors this close to an edge count as having reached it.
export const REACH = 26;
const CRUMB = 20;

export const fresh = (arms) => ({ arms, piece: wedge(arms), scraps: [], cuts: [] });

const edgesOf = (piece) => [
  ...piece.loops.flatMap((loop) => loop.map((p, i) => [p, loop[(i + 1) % loop.length]])),
  ...piece.slits,
];

function nearestEdge(piece, { x, y }) {
  return edgesOf(piece).map(([p, q]) => nearestOn(p, q, x, y))
    .reduce((best, hit) => (hit.distance < best.distance ? hit : best));
}

// An end that stops just short of an edge is carried across it.
function reachOut(piece, end) {
  if (!inPiece(piece, end.x, end.y)) return [];
  const { x, y, distance } = nearestEdge(piece, end);
  if (distance > REACH || !distance) return [];
  const beyond = (distance + 3) / distance;
  return [{ x: end.x + (x - end.x) * beyond, y: end.y + (y - end.y) * beyond }];
}

const slitLength = (piece) => piece.slits.reduce((sum, [p, q]) => sum + Math.hypot(q.x - p.x, q.y - p.y), 0);

// Scissors can only start from an edge, a hole or a slit.
export const canStart = (paper, at) =>
  !inPiece(paper.piece, at.x, at.y) || nearestEdge(paper.piece, at).distance <= REACH;

export function snipAlong(paper, path) {
  const line = [...reachOut(paper.piece, path[0]), ...path, ...reachOut(paper.piece, path.at(-1))];
  const [piece, ...bits] = cut(paper.piece, line);
  const scraps = bits.filter((bit) => pieceArea(bit) > CRUMB);
  return {
    arms: paper.arms,
    piece,
    scraps,
    // Cut into the paper without freeing any of it.
    slit: !scraps.length && slitLength(piece) > slitLength(paper.piece) + 1,
    cuts: [...paper.cuts, path],
  };
}

export const replay = (arms, cuts) => cuts.reduce(snipAlong, fresh(arms));
