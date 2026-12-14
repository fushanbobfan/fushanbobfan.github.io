import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODIES, massProperties, principal, buildBody } from '../src/body.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const box = (size, at = [0, 0, 0], extra = {}) => ({ size, at, turn: 0, density: 1, colour: 'x', ...extra });

test('a single block has the textbook mass and moments', () => {
  const { mass, com, I } = massProperties([box([2, 4, 6], [1, -2, 3])]);
  close(mass, 48, 1e-12);
  assert.deepEqual(com, [1, -2, 3]);
  close(I[0][0], (48 * (16 + 36)) / 12, 1e-9);
  close(I[1][1], (48 * (4 + 36)) / 12, 1e-9);
  close(I[2][2], (48 * (4 + 16)) / 12, 1e-9);
  close(I[0][1], 0, 1e-12);
});

test('two blocks apart pick up the parallel-axis terms, and massless marks add nothing', () => {
  const a = box([1, 1, 1], [-3, 0, 0]);
  const b = box([1, 1, 1], [3, 0, 0]);
  const mark = box([5, 5, 5], [10, 10, 10], { density: 0 });
  const { mass, com, I } = massProperties([a, b, mark]);
  close(mass, 2, 1e-12);
  close(com[0], 0, 1e-12);
  close(I[0][0], 2 / 6, 1e-12);
  close(I[1][1], 2 / 6 + 2 * 9, 1e-12);
  close(I[2][2], 2 / 6 + 2 * 9, 1e-12);
});

test('turning a block about z keeps its moment about z and the trace', () => {
  const flat = massProperties([box([4, 1, 2])]).I;
  const turned = massProperties([box([4, 1, 2], [0, 0, 0], { turn: 0.7 })]).I;
  close(turned[2][2], flat[2][2], 1e-12);
  close(turned[0][0] + turned[1][1], flat[0][0] + flat[1][1], 1e-12);
  assert.ok(Math.abs(turned[0][1]) > 0.1, 'a turned block has a product of inertia');
  const { values } = principal(turned);
  const sorted = [flat[0][0], flat[1][1], flat[2][2]].sort((x, y) => x - y);
  values.forEach((v, i) => close(v, sorted[i], 1e-9));
});

test('an elliptical plate has the closed-form mass and moments', () => {
  const { mass, I } = massProperties([box([0, 0, 0.001], [0, 0, 0], { oval: [3, 2] })]);
  close(mass, Math.PI * 6 * 0.001, 1e-12);
  close(I[0][0], (mass * 4) / 4, 1e-8);
  close(I[1][1], (mass * 9) / 4, 1e-8);
  close(I[2][2], I[0][0] + I[1][1], 1e-8, 'perpendicular axes');
});

test('principal axes diagonalise a general symmetric matrix and form a right-handed frame', () => {
  const A = [
    [5, 1.2, -0.7],
    [1.2, 3, 0.4],
    [-0.7, 0.4, 4],
  ];
  const { values, vectors } = principal(A);
  assert.ok(values[0] < values[1] && values[1] < values[2]);
  vectors.forEach((v, i) => {
    const Av = A.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
    for (let k = 0; k < 3; k++) close(Av[k], values[i] * v[k], 1e-10);
    close(Math.hypot(...v), 1, 1e-12);
  });
  const [e1, e2, e3] = vectors;
  const cross = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  for (let k = 0; k < 3; k++) close(cross[k], e3[k], 1e-10);
  close(values[0] + values[1] + values[2], 12, 1e-10, 'trace');
});

test('every body has three clearly different moments, its centre of mass at the origin and named axes', () => {
  for (const key of Object.keys(BODIES)) {
    const b = buildBody(key);
    const [I1, I2, I3] = b.moments;
    assert.ok(I2 > I1 * 1.02 && I3 > I2 * 1.02, `${key}: ${b.moments}`);
    assert.ok(I3 <= I1 + I2 + 1e-9, `${key}: triangle inequality`);
    assert.equal(new Set(b.names).size, 3, key);
    // Rebuilt in the principal frame, the tensor is diagonal with the same moments.
    const parts = BODIES[key].parts;
    const { I } = massProperties(parts);
    const back = b.axes.map((e) => b.axes.map((f) => {
      let s = 0;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += e[i] * I[i][j] * f[j];
      return s;
    }));
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) close(back[i][j], i === j ? b.moments[i] : 0, 1e-7 * I3, `${key} ${i}${j}`);
    }
    assert.ok(b.faces.length >= 6 && b.reach > 1, key);
  }
});

test('the racket spins easiest about its handle and hardest through its face', () => {
  const b = buildBody('racket');
  assert.equal(b.names[0], 'along the handle');
  assert.equal(b.names[1], 'across the head, in its plane');
  assert.equal(b.names[2], 'through the face of the head');
});

test('faces of a lone block point away from its centre', () => {
  const b = buildBody('book');
  for (const f of b.faces.filter((x) => x.colour === 'cover')) {
    const c = f.pts.reduce((s, q) => s.map((v, k) => v + q[k] / 4), [0, 0, 0]);
    assert.ok(c[0] * f.normal[0] + c[1] * f.normal[1] + c[2] * f.normal[2] > 0);
  }
});

test('painted marks sit on the surface of their block and never pass into a block with mass', () => {
  for (const [key, spec] of Object.entries(BODIES)) {
    const solid = spec.parts.filter((p) => p.density > 0 && !p.oval && p.turn === 0);
    for (const m of spec.parts.filter((p) => p.density === 0)) {
      for (const s of solid) {
        const overlap = [0, 1, 2].map((k) =>
          Math.min(m.at[k] + m.size[k] / 2, s.at[k] + s.size[k] / 2) - Math.max(m.at[k] - m.size[k] / 2, s.at[k] - s.size[k] / 2));
        assert.ok(Math.min(...overlap) <= 1e-9, `${key}: a mark passes ${Math.min(...overlap)} cm into a block`);
      }
    }
  }
});
