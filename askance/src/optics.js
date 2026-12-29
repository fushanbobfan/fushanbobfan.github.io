// Light between a sheet of paper, a round mirror standing on it and an eye.
// Lengths are in centimetres: x to the right, y away from the viewer, z up from the paper.
// The axis of the mirror is the line x = y = 0.

// A drinks can is this tall, and 6.6 cm across.
export const TALL = 12;

// Where the picture is meant to be seen from.
export const PLACE = { turn: 0, far: 40, high: 40 };

export const eyeAt = ({ turn, far, high }) => {
  const a = (turn * Math.PI) / 180;
  return [far * Math.sin(a), -far * Math.cos(a), high];
};

export const HIT = { WALL: 0, SHEET: 1, MIRROR: 2, LID: 3 };

// Follow a line of sight from `eye` along `dir` until it reaches the paper, straight or by way of
// the mirror. A radius of 0 stands for no mirror. Writes to `out` what it met, the point of the paper, and where on the mirror it turned.
export function trace(eye, dir, radius, out = {}) {
  // Indexed, not unpacked: this runs a few million times for one picture.
  const ex = eye[0];
  const ey = eye[1];
  const ez = eye[2];
  const dx = dir[0];
  const dy = dir[1];
  const dz = dir[2];
  out.hit = HIT.WALL;
  const a = dx * dx + dy * dy;
  const b = ex * dx + ey * dy;
  const under = b * b - a * (ex * ex + ey * ey - radius * radius);
  if (radius > 0 && under > 0 && b < 0) {
    const root = Math.sqrt(under);
    const t = (-b - root) / a;
    const z = ez + t * dz;
    if (z > TALL && ez + ((-b + root) / a) * dz < TALL) {
      out.hit = HIT.LID;
      return out;
    }
    if (z >= 0 && z <= TALL) {
      const qx = ex + t * dx;
      const qy = ey + t * dy;
      const turn = (2 * (dx * qx + dy * qy)) / (radius * radius);
      out.qx = qx;
      out.qy = qy;
      out.qz = z;
      if (dz >= 0) return out;
      const s = -z / dz;
      out.hit = HIT.MIRROR;
      out.x = qx + s * (dx - turn * qx);
      out.y = qy + s * (dy - turn * qy);
      return out;
    }
  }
  if (dz >= 0) return out;
  out.hit = HIT.SHEET;
  out.x = ex - (ez / dz) * dx;
  out.y = ey - (ez / dz) * dy;
  return out;
}

// The picture seems to stand upright inside the mirror, across its axis. It is measured in its own
// widths: u from 0 to 1 across, v from 0 to `RISE` upwards.
export const RISE = 4 / 3;
const LIFT = 0.5;
export const widthIn = (radius) => 1.4 * radius;

export function standing(u, v, radius) {
  const width = widthIn(radius);
  return [(u - 0.5) * width, 0, LIFT + v * width];
}

const between = (from, to) => to.map((c, i) => c - from[i]);

// The spot on the paper that shows up at (u, v) in the picture, for an eye in the right place.
export function smear(u, v, radius, eye = eyeAt(PLACE)) {
  const { x, y, qx, qy, qz } = trace(eye, between(eye, standing(u, v, radius)), radius);
  return { x, y, turned: [qx, qy, qz] };
}

// How long the edge of the picture at height v becomes on the paper.
export function spread(v, radius, steps = 200) {
  let length = 0;
  let last = smear(0, v, radius);
  for (let i = 1; i <= steps; i++) {
    const next = smear(i / steps, v, radius);
    length += Math.hypot(next.x - last.x, next.y - last.y);
    last = next;
  }
  return length;
}
