// Rigid bodies built from rectangular blocks: their mass, centre of mass,
// inertia tensor and principal axes, and the faces to draw them with.
// Lengths are in centimetres and every block has the same density unless it
// says otherwise, so masses are in grams of a material of density 1.

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a) => Math.hypot(a[0], a[1], a[2]);

// A block: `size` along its own x, y, z; centre `at`; turned by `turn`
// radians about the z axis; `density` 0 marks a painted mark with no mass.
function block(size, at, colour, extra = {}) {
  return { size, at, turn: 0, density: 1, colour, ...extra };
}

function racket() {
  const parts = [];
  // The head: an elliptical frame of short blocks around (0, 18).
  const ax = 12;
  const ay = 15;
  const n = 32;
  const pt = (i) => {
    const t = (i / n) * 2 * Math.PI;
    return [ax * Math.cos(t), 18 + ay * Math.sin(t), 0];
  };
  for (let i = 0; i < n; i++) {
    const p = pt(i);
    const q = pt(i + 1);
    const len = norm(sub(q, p));
    parts.push(block([len * 1.04, 1.1, 2.2], scale([p[0] + q[0], p[1] + q[1], 0], 0.5), 'frame', { turn: Math.atan2(q[1] - p[1], q[0] - p[0]) }));
  }
  // Strings: a thin light sheet inside the frame.
  parts.push(block([0, 0, 0.15], [0, 18, 0], 'strings', { density: 0.12, oval: [ax - 0.5, ay - 0.5] }));
  parts.push(block([2.2, 5, 2], [0, 0.6, 0], 'frame'));
  parts.push(block([2.8, 20, 3.2], [0, -12, 0], 'grip'));
  parts.push(block([3.0, 0.6, 3.4], [0, -22.3, 0], 'mark', { density: 0 }));
  return parts;
}

export const BODIES = {
  racket: {
    name: 'tennis racket',
    parts: racket(),
    axes: { x: 'across the head, in its plane', y: 'along the handle', z: 'through the face of the head' },
  },
  wingnut: {
    name: 'wing nut',
    parts: [
      block([1.6, 1.6, 1.2], [0, 0, 0], 'steel'),
      block([2.4, 0.35, 1.8], [-2.0, 0, 0.5], 'steel'),
      block([2.4, 0.35, 1.8], [2.0, 0, 0.5], 'steel'),
      block([0.9, 0.38, 0.5], [3.0, 0, 1.15], 'mark', { density: 0 }),
    ],
    axes: { x: 'through both wings', y: 'across the wings, flat side on', z: 'along the bolt' },
  },
  tbar: {
    name: 'T-handle',
    parts: [
      block([8, 1, 1], [0, 0, 0], 'steel'),
      block([1, 6, 1], [0, 3.5, 0], 'steel'),
      block([1.06, 0.5, 1.06], [0, 6.3, 0], 'mark', { density: 0 }),
    ],
    axes: { x: 'along the bar', y: 'along the stem', z: 'square to both' },
  },
  phone: {
    name: 'phone',
    parts: [
      block([7.2, 15, 0.8], [0, 0, 0], 'case'),
      block([6.6, 14.2, 0.04], [0, 0, 0.41], 'screen', { density: 0 }),
      block([1.6, 0.25, 0.06], [0, 6.8, 0.44], 'mark', { density: 0 }),
    ],
    axes: { x: 'across the screen', y: 'along the phone', z: 'through the screen' },
  },
  book: {
    name: 'book',
    parts: [
      block([15, 23, 3], [0, 0, 0], 'cover'),
      block([0.1, 23.02, 3.02], [-7.53, 0, 0], 'mark', { density: 0 }),
    ],
    axes: { x: 'across the cover', y: 'along the spine', z: 'through the cover' },
  },
};

// An `oval` block is an elliptical plate with semi-axes oval[0], oval[1].
const partMass = (p) => p.density * p.size[2] * (p.oval ? Math.PI * p.oval[0] * p.oval[1] : p.size[0] * p.size[1]);

function ownMoments(p, m) {
  const c = p.size[2];
  if (p.oval) {
    const [a, b] = p.oval;
    return [m * (b * b / 4 + c * c / 12), m * (a * a / 4 + c * c / 12), (m * (a * a + b * b)) / 4];
  }
  const [a, b] = p.size;
  return [(m * (b * b + c * c)) / 12, (m * (a * a + c * c)) / 12, (m * (a * a + b * b)) / 12];
}

function rotZ(turn) {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
}

const apply = (M, v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];

// Mass, centre of mass and inertia tensor about the centre of mass.
export function massProperties(parts) {
  let mass = 0;
  let mom = [0, 0, 0];
  for (const p of parts) {
    const m = partMass(p);
    mass += m;
    mom = mom.map((v, k) => v + m * p.at[k]);
  }
  const com = scale(mom, 1 / mass);
  const I = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const p of parts) {
    const m = partMass(p);
    if (!m) continue;
    const own = ownMoments(p, m);
    const R = rotZ(p.turn);
    const d = sub(p.at, com);
    const dd = dot(d, d);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        let v = 0;
        for (let k = 0; k < 3; k++) v += R[i][k] * own[k] * R[j][k];
        I[i][j] += v + m * ((i === j ? dd : 0) - d[i] * d[j]);
      }
    }
  }
  return { mass, com, I };
}

// Eigenvalues (ascending) and unit eigenvectors of a symmetric 3x3 matrix by
// cyclic Jacobi rotations. The vectors form a right-handed frame.
export function principal(I) {
  const A = I.map((r) => r.slice());
  const V = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 50; sweep++) {
    const off = A[0][1] ** 2 + A[0][2] ** 2 + A[1][2] ** 2;
    if (off < 1e-30 * (A[0][0] ** 2 + A[1][1] ** 2 + A[2][2] ** 2 + 1e-300)) break;
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ]) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = A[k][p];
        const akq = A[k][q];
        A[k][p] = c * akp - s * akq;
        A[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = A[p][k];
        const aqk = A[q][k];
        A[p][k] = c * apk - s * aqk;
        A[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = V[k][p];
        const vkq = V[k][q];
        V[k][p] = c * vkp - s * vkq;
        V[k][q] = s * vkp + c * vkq;
      }
    }
  }
  const order = [0, 1, 2].sort((i, j) => A[i][i] - A[j][j]);
  const values = order.map((i) => A[i][i]);
  const vectors = order.map((i) => [V[0][i], V[1][i], V[2][i]]);
  const [e1, e2] = vectors;
  const e3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  vectors[2] = e3;
  return { values, vectors };
}

// The eight corners of a block in the frame it was built in.
function corners(p) {
  const R = rotZ(p.turn);
  const out = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const local = [(sx * p.size[0]) / 2, (sy * p.size[1]) / 2, (sz * p.size[2]) / 2];
        const r = apply(R, local);
        out.push([r[0] + p.at[0], r[1] + p.at[1], r[2] + p.at[2]]);
      }
    }
  }
  return out;
}

// Corner indices of the six faces, listed so each faces outward.
const FACES = [
  [0, 1, 3, 2],
  [4, 6, 7, 5],
  [0, 4, 5, 1],
  [2, 3, 7, 6],
  [0, 2, 6, 4],
  [1, 5, 7, 3],
];

function ovalFaces(p, toFrame) {
  const [a, b] = p.oval;
  const ring = [];
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) * 2 * Math.PI;
    ring.push([p.at[0] + a * Math.cos(t), p.at[1] + b * Math.sin(t), p.at[2]]);
  }
  const top = ring.map((q) => toFrame([q[0], q[1], q[2] + p.size[2] / 2]));
  const bottom = ring.map((q) => toFrame([q[0], q[1], q[2] - p.size[2] / 2])).reverse();
  const centre = toFrame(p.at);
  const up = sub(toFrame([p.at[0], p.at[1], p.at[2] + 1]), centre);
  return [
    { pts: top, normal: up, colour: p.colour, net: true },
    { pts: bottom, normal: scale(up, -1), colour: p.colour, net: true },
  ];
}

// Builds a body in its principal frame: the centre of mass at the origin and
// the axes ordered by moment, smallest first.
export function buildBody(key) {
  const spec = BODIES[key];
  const { mass, com, I } = massProperties(spec.parts);
  const { values, vectors } = principal(I);
  const toFrame = (q) => {
    const d = sub(q, com);
    return vectors.map((e) => dot(e, d));
  };
  const faces = [];
  for (const p of spec.parts) {
    if (p.oval) {
      faces.push(...ovalFaces(p, toFrame));
      continue;
    }
    const c = corners(p).map(toFrame);
    const mid = toFrame(p.at);
    for (const f of FACES) {
      const pts = f.map((i) => c[i]);
      const centre = scale(pts.reduce((s, q) => [s[0] + q[0], s[1] + q[1], s[2] + q[2]], [0, 0, 0]), 0.25);
      const out = sub(centre, mid);
      const n = norm(out);
      faces.push({ pts, normal: n > 0 ? scale(out, 1 / n) : [0, 0, 1], colour: p.colour });
    }
  }
  // Name each principal axis after the build-frame axis it lies along.
  const names = vectors.map((e) => {
    const k = [0, 1, 2].reduce((best, i) => (Math.abs(e[i]) > Math.abs(e[best]) ? i : best), 0);
    return spec.axes['xyz'[k]];
  });
  let reach = 0;
  for (const f of faces) for (const q of f.pts) reach = Math.max(reach, norm(q));
  return { key, name: spec.name, mass, com, moments: values, axes: vectors, names, faces, reach };
}
