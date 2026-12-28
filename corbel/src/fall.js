// What happens once a stack lets go: rigid boxes under gravity, with contacts solved by
// repeated impulses. Lengths are in bricks, y points up and the top of the table is y = 0.

export const THICK = 0.22;
export const DROP = 1.5;

const GRAVITY = 14;
const FRICTION = 0.6;
const STEP = 1 / 480;
const ROUNDS = 12;
// Boxes may sink into each other this far, which keeps resting contacts from flickering.
const SLOP = 0.001;

const box = (x, y, halfWidth, halfHeight, fixed) => ({
  x, y, angle: 0, vx: 0, vy: 0, spin: 0, halfWidth, halfHeight,
  lightness: fixed ? 0 : 1,
  ease: fixed ? 0 : 3 / (halfWidth ** 2 + halfHeight ** 2),
});

// Balance is worked out without friction, so a pile that fails must not hang on by friction
// either: bricks that lay on each other slide almost freely until one of them has tipped.
const TIPPED = 0.08;
const SLICK = 0.01;
const level = ({ angle }) => Math.abs(angle) < TIPPED;

// `bricks` are the middles of the bricks, as { x, y }.
export function release(places) {
  const table = box(-20, -DROP, 20, DROP, true);
  const floor = box(0, -DROP - 1, 60, 1, true);
  const bodies = places.map(({ x, y }) => box(x, y, 0.5, THICK / 2, false));
  const stacked = new Map(bodies.map((a) => [a, new Set(bodies.filter((b) => Math.abs(Math.abs(a.y - b.y) - THICK) < 1e-6))]));
  return {
    bodies,
    stacked,
    fixed: [table, floor],
    pushes: new Map(),
    owed: 0,
    calm: 0,
    stirred: false,
  };
}

const sides = ({ angle, halfWidth, halfHeight }) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [
    { nx: c, ny: s, out: halfWidth, across: halfHeight },
    { nx: -s, ny: c, out: halfHeight, across: halfWidth },
    { nx: -c, ny: -s, out: halfWidth, across: halfHeight },
    { nx: s, ny: -c, out: halfHeight, across: halfWidth },
  ];
};

// The side of `a` that `b` is furthest outside of, and by how much.
function deepest(a, b) {
  const [ux, uy] = [Math.cos(b.angle), Math.sin(b.angle)];
  let best = null;
  sides(a).forEach((side, index) => {
    const { nx, ny, out } = side;
    const reach = Math.abs(nx * ux + ny * uy) * b.halfWidth + Math.abs(-nx * uy + ny * ux) * b.halfHeight;
    const gap = nx * (b.x - a.x) + ny * (b.y - a.y) - out - reach;
    if (!best || gap > best.gap) best = { ...side, index, gap };
  });
  return best;
}

// Up to two points where boxes a and b touch, with the direction from a to b.
export function touching(a, b) {
  const fromA = deepest(a, b);
  if (fromA.gap > 0) return [];
  const fromB = deepest(b, a);
  if (fromB.gap > 0) return [];
  // Prefer the first box when it hardly matters, so that the choice does not flicker.
  const flip = fromB.gap > fromA.gap + 0.002;
  const [face, held, other] = flip ? [fromB, b, a] : [fromA, a, b];

  // The side of the other box that looks back at this face.
  let facing = null;
  sides(other).forEach((side, index) => {
    const look = side.nx * face.nx + side.ny * face.ny;
    if (!facing || look < facing.look) facing = { ...side, index, look };
  });
  const [tx, ty] = [-facing.ny, facing.nx];
  const middle = [other.x + facing.nx * facing.out, other.y + facing.ny * facing.out];
  let ends = [-1, 1].map((end) => ({
    x: middle[0] + tx * end * facing.across,
    y: middle[1] + ty * end * facing.across,
  }));

  // Cut that side down to the width of the face.
  const [sx, sy] = [-face.ny, face.nx];
  const along = (p) => (p.x - held.x) * sx + (p.y - held.y) * sy;
  for (const way of [-1, 1]) {
    const beyond = ends.map((p) => way * along(p) - face.across);
    if (beyond[0] > 0 && beyond[1] > 0) return [];
    if (beyond[0] > 0 || beyond[1] > 0) {
      const t = beyond[0] / (beyond[0] - beyond[1]);
      const cut = { x: ends[0].x + t * (ends[1].x - ends[0].x), y: ends[0].y + t * (ends[1].y - ends[0].y) };
      ends = beyond[0] > 0 ? [cut, ends[1]] : [ends[0], cut];
    }
  }
  const way = flip ? -1 : 1;
  return ends.map((p, end) => ({
    x: p.x,
    y: p.y,
    nx: face.nx * way,
    ny: face.ny * way,
    depth: face.out - ((p.x - held.x) * face.nx + (p.y - held.y) * face.ny),
    key: `${flip}${face.index}${facing.index}${end}`,
  })).filter(({ depth }) => depth >= 0);
}

function push(contact, normal, sideways) {
  const { a, b, ax, ay, bx, by, nx, ny } = contact;
  const [px, py] = [nx * normal - ny * sideways, ny * normal + nx * sideways];
  a.vx -= px * a.lightness;
  a.vy -= py * a.lightness;
  a.spin -= (ax * py - ay * px) * a.ease;
  b.vx += px * b.lightness;
  b.vy += py * b.lightness;
  b.spin += (bx * py - by * px) * b.ease;
}

function approach({ a, b, ax, ay, bx, by, nx, ny }) {
  const vx = b.vx - b.spin * by - a.vx + a.spin * ay;
  const vy = b.vy + b.spin * bx - a.vy - a.spin * ax;
  return [vx * nx + vy * ny, vy * nx - vx * ny];
}

function findContacts(world) {
  const all = [...world.fixed, ...world.bodies];
  const contacts = [];
  for (let j = world.fixed.length; j < all.length; j += 1) {
    for (let i = 0; i < j; i += 1) {
      const [a, b] = [all[i], all[j]];
      if (a.lightness && Math.hypot(a.x - b.x, a.y - b.y) > 1.1) continue;
      for (const point of touching(a, b)) {
        const [ax, ay, bx, by] = [point.x - a.x, point.y - a.y, point.x - b.x, point.y - b.y];
        const heft = (dx, dy) => 1 / (a.lightness + b.lightness
          + a.ease * (ax * dy - ay * dx) ** 2 + b.ease * (bx * dy - by * dx) ** 2);
        const key = `${i},${j},${point.key}`;
        const contact = {
          ...point, a, b, ax, ay, bx, by, key, normal: 0, sideways: 0,
          along: heft(point.nx, point.ny),
          across: heft(-point.ny, point.nx),
          friction: world.stacked.get(a)?.has(b) && level(a) && level(b) ? SLICK : FRICTION,
          lift: Math.min(1.5, (0.1 / STEP) * Math.max(0, point.depth - SLOP)),
          ...world.pushes.get(key),
        };
        contacts.push(contact);
      }
    }
  }
  return contacts;
}

function step(world) {
  for (const body of world.bodies) body.vy -= GRAVITY * STEP;
  const contacts = findContacts(world);
  // Start from the pushes of the step before.
  for (const contact of contacts) push(contact, contact.normal, contact.sideways);
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const contact of contacts) {
      const slide = contact.sideways - approach(contact)[1] * contact.across;
      const grip = contact.friction * contact.normal;
      const sideways = Math.max(-grip, Math.min(grip, slide));
      push(contact, 0, sideways - contact.sideways);
      contact.sideways = sideways;
      const normal = Math.max(0, contact.normal + (contact.lift - approach(contact)[0]) * contact.along);
      push(contact, normal - contact.normal, 0);
      contact.normal = normal;
    }
  }
  world.pushes = new Map(contacts.map(({ key, normal, sideways }) => [key, { normal, sideways }]));
  let busy = false;
  for (const body of world.bodies) {
    body.x += body.vx * STEP;
    body.y += body.vy * STEP;
    body.angle += body.spin * STEP;
    const pace = Math.hypot(body.vx, body.vy) + Math.abs(body.spin);
    busy ||= pace > 0.03;
    world.stirred ||= pace > 0.3;
  }
  world.calm = busy ? 0 : world.calm + STEP;
}

export function advance(world, seconds) {
  world.owed += seconds;
  while (world.owed >= STEP) {
    step(world);
    world.owed -= STEP;
  }
}

// Down and at rest. A pile on a knife edge starts so slowly that a calm before the fall proves
// little.
export const settled = ({ calm, stirred }) => calm > (stirred ? 1 : 5);
