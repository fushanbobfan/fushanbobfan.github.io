// Cutting a flat piece of paper along drawn lines.
//
// A piece is { loops, slits }. Each loop is a ring of points { x, y, side } with
// the paper on the left of every edge, so the outside runs anticlockwise and holes
// run clockwise; `side` names the edge from that point to the next. Slits are
// segments [p, q] that have been cut without setting anything free.

export const NEAR = 1e-3;

export const area = (loop) => loop.reduce((sum, p, i) => {
  const q = loop[(i + 1) % loop.length];
  return sum + (p.x * q.y - q.x * p.y) / 2;
}, 0);

export const pieceArea = (piece) => piece.loops.reduce((sum, loop) => sum + area(loop), 0);

const within = (loop, x, y) => {
  let inside = false;
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length];
    if (p.y > y !== q.y > y && x < p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y)) inside = !inside;
  });
  return inside;
};

export const inPiece = (piece, x, y) =>
  piece.loops.reduce((inside, loop) => inside !== within(loop, x, y), false);

// The nearest point to (x, y) on the segment pq, and how far along it lies.
export function nearestOn(p, q, x, y) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / length)) : 0;
  const at = { x: p.x + t * dx, y: p.y + t * dy };
  return { ...at, t, distance: Math.hypot(at.x - x, at.y - y) };
}

// Where each edge has to be broken so that edges only ever meet at their ends.
function breaks(edges, from) {
  const splits = edges.map(() => [0, 1]);
  for (let i = from; i < edges.length; i++) {
    for (let j = 0; j < i; j++) {
      const [a, b] = [edges[i], edges[j]];
      for (const [k, edge, other] of [[i, a, b], [j, b, a]]) {
        for (const end of [other.p, other.q]) {
          const hit = nearestOn(edge.p, edge.q, end.x, end.y);
          if (hit.distance < NEAR) splits[k].push(hit.t);
        }
      }
      const [ux, uy] = [a.q.x - a.p.x, a.q.y - a.p.y];
      const [vx, vy] = [b.q.x - b.p.x, b.q.y - b.p.y];
      const cross = ux * vy - uy * vx;
      if (Math.abs(cross) < 1e-9) continue;
      const [wx, wy] = [b.p.x - a.p.x, b.p.y - a.p.y];
      const s = (wx * vy - wy * vx) / cross;
      const t = (wx * uy - wy * ux) / cross;
      if (s > 0 && s < 1 && t > 0 && t < 1) {
        splits[i].push(s);
        splits[j].push(t);
      }
    }
  }
  return splits.map((list) => list.sort((s, t) => s - t));
}

// Follow the half-edges round, always turning as sharply left as the paper allows.
function trace(halves) {
  const leaving = new Map();
  for (const h of halves) {
    if (!leaving.has(h.from)) leaving.set(h.from, []);
    leaving.get(h.from).push(h);
    h.angle = Math.atan2(h.to.y - h.from.y, h.to.x - h.from.x);
    h.ring = null;
  }
  const after = (h) => {
    const back = Math.atan2(h.from.y - h.to.y, h.from.x - h.to.x);
    let best = null;
    let least = Infinity;
    for (const next of leaving.get(h.to) ?? []) {
      let turn = back - next.angle;
      while (turn <= 1e-12) turn += 2 * Math.PI;
      if (turn < least) [best, least] = [next, turn];
    }
    return best;
  };
  const rings = [];
  for (const start of halves) {
    if (start.ring) continue;
    const ring = [];
    for (let h = start; h && !h.ring; h = after(h)) {
      h.ring = ring;
      ring.push(h);
    }
    rings.push(ring);
  }
  return rings;
}

// Splitting leaves points in the middle of straight edges; take them out again.
function tidy(loop) {
  return loop.filter((p, i) => {
    const before = loop[(i + loop.length - 1) % loop.length];
    const next = loop[(i + 1) % loop.length];
    return before.side !== p.side || nearestOn(before, next, p.x, p.y).distance > NEAR / 10;
  });
}

// Cut a piece along a line of points. Returns the pieces it leaves, largest first.
export function cut(piece, path) {
  const edges = piece.loops.flatMap((loop) => loop.map((p, i) => ({ p, q: loop[(i + 1) % loop.length], side: p.side })));
  const rim = edges.length;
  for (const [p, q] of piece.slits) edges.push({ p, q });
  for (let i = 1; i < path.length; i++) edges.push({ p: path[i - 1], q: path[i] });

  // Points nearer than NEAR are one and the same; a grid keeps the search short.
  const cells = new Map();
  const point = (x, y) => {
    const [column, row] = [Math.floor(x / NEAR), Math.floor(y / NEAR)];
    for (const i of [0, -1, 1]) {
      for (const j of [0, -1, 1]) {
        const found = cells.get(`${column + i},${row + j}`)?.find((v) => Math.hypot(v.x - x, v.y - y) < NEAR);
        if (found) return found;
      }
    }
    const made = { x, y };
    const key = `${column},${row}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(made);
    return made;
  };
  let halves = [];
  const seen = new Map();
  const taken = (a, b) => seen.get(a)?.has(b) || seen.get(b)?.has(a);
  breaks(edges, rim).forEach((list, i) => {
    const { p, q, side } = edges[i];
    const stops = list.map((t) => (t === 0 ? point(p.x, p.y) : t === 1 ? point(q.x, q.y)
      : point(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y))));
    for (let k = 1; k < stops.length; k++) {
      const [from, to] = [stops[k - 1], stops[k]];
      if (from === to || taken(from, to)) continue;
      if (i >= rim && !inPiece(piece, (from.x + to.x) / 2, (from.y + to.y) / 2)) continue;
      if (!seen.has(from)) seen.set(from, new Set());
      seen.get(from).add(to);
      const half = { from, to, side: side ?? 'cut' };
      halves.push(half);
      if (i >= rim) {
        half.twin = { from: to, to: from, side: 'cut', twin: half };
        halves.push(half.twin);
      }
    }
  });

  // A cut with the same paper on both sides of it frees nothing: it is a slit.
  const slits = [];
  let rings;
  for (;;) {
    rings = trace(halves);
    const loose = new Set(halves.filter((h) => h.twin && h.ring === h.twin.ring));
    if (!loose.size) break;
    const listed = new Set();
    for (const h of loose) {
      if (!listed.has(h.twin)) slits.push([h.from, h.to]);
      listed.add(h);
    }
    halves = halves.filter((h) => !loose.has(h));
  }

  const loops = rings.map((ring) => tidy(ring.map(({ from, side }) => ({ x: from.x, y: from.y, side }))))
    .filter((loop) => loop.length > 2);
  const pieces = loops.filter((loop) => area(loop) > 0).sort((a, b) => area(a) - area(b))
    .map((loop) => ({ loops: [loop], slits: [] }));
  for (const hole of loops.filter((loop) => area(loop) < 0)) {
    // The smallest outline round a hole owns it; a freed scrap inside the hole does not.
    const { x, y } = justOutside(hole);
    pieces.find((candidate) => within(candidate.loops[0], x, y))?.loops.push(hole);
  }
  for (const [p, q] of slits) {
    pieces.find((candidate) => inPiece(candidate, (p.x + q.x) / 2, (p.y + q.y) / 2))?.slits.push([p, q]);
  }
  return pieces.sort((a, b) => pieceArea(b) - pieceArea(a));
}

// A point on the paper beside a hole's longest edge.
function justOutside(hole) {
  const lengths = hole.map((p, i) => Math.hypot(hole[(i + 1) % hole.length].x - p.x, hole[(i + 1) % hole.length].y - p.y));
  const longest = lengths.indexOf(Math.max(...lengths));
  const [p, q] = [hole[longest], hole[(longest + 1) % hole.length]];
  const step = (2 * NEAR) / lengths[longest];
  return { x: (p.x + q.x) / 2 - (q.y - p.y) * step, y: (p.y + q.y) / 2 + (q.x - p.x) * step };
}
