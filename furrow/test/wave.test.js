import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  G, KELVIN, fillRows, froude, groupSpeed, heightAt, phaseSpeed, rayAngle,
  steadyWavenumber, transverseWavelength, waveSamples,
} from '../src/wave.js';

const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('the Kelvin angle is asin(1/3), about 19.47 degrees', () => {
  close((KELVIN * 180) / Math.PI, 19.4712, 1e-4);
});

test('deep-water energy travels at half the phase speed', () => {
  for (const k of [0.1, 1, 6.3]) close(groupSpeed(k) / phaseSpeed(k), 0.5, 1e-12);
  close(phaseSpeed(2 * Math.PI / 10), Math.sqrt((G * 10) / (2 * Math.PI)), 1e-12);
});

test('the transverse wave runs at the boat speed', () => {
  for (const U of [1, 4, 12]) {
    const k = (2 * Math.PI) / transverseWavelength(U);
    close(phaseSpeed(k), U, 1e-9);
    close(steadyWavenumber(U, 0), k, 1e-9);
  }
});

test('a wave turned by theta runs at U cos(theta)', () => {
  const U = 5;
  for (const theta of [0.2, 0.6, 1.1]) close(phaseSpeed(steadyWavenumber(U, theta)), U * Math.cos(theta), 1e-9);
});

test('no wave lies outside the Kelvin wedge, and the edge is the wave at tan(theta) = 1/sqrt 2', () => {
  let widest = 0;
  for (let theta = 0; theta < Math.PI / 2; theta += 1e-4) widest = Math.max(widest, rayAngle(theta));
  close(widest, KELVIN, 1e-7);
  close(rayAngle(Math.atan(1 / Math.SQRT2)), KELVIN, 1e-12);
  close(rayAngle(0), 0, 1e-12);
});

test('the hull Froude number is U / sqrt(gL)', () => {
  close(froude(Math.sqrt(G * 9), 9), 1, 1e-12);
});

test('the wave sum is symmetric about the track and zero ahead of the boat', () => {
  const S = waveSamples(5, 10, 601);
  for (const [s, y] of [[3, 1], [20, 6.5], [41, -9]]) close(heightAt(S, s, y), heightAt(S, s, -y), 1e-9);
  assert.equal(heightAt(S, -2, 0), 0);
});

test('far behind the boat the wake is quiet outside the Kelvin wedge', () => {
  const U = 6;
  const L = 10;
  const S = waveSamples(U, L, 2001);
  const lambda = transverseWavelength(U);
  const energy = (deg) => {
    const phi = (deg * Math.PI) / 180;
    let e = 0;
    let n = 0;
    for (let R = 8 * lambda; R <= 12 * lambda; R += lambda / 40) {
      const h = heightAt(S, R * Math.cos(phi), R * Math.sin(phi));
      e += h * h;
      n += 1;
    }
    return e / n;
  };
  assert.ok(energy(25) < energy(17.5) / 50, 'outside the wedge should be far quieter than at its edge');
});

test('fillRows fills the grid and mirrors it about the track', () => {
  const S = waveSamples(4, 8, 301);
  const view = { cols: 12, rows: 7, length: 40, width: 20 };
  const grid = new Float32Array(view.cols * view.rows).fill(NaN);
  fillRows(grid, S, view, 0, view.rows);
  assert.ok(grid.every(Number.isFinite));
  for (let c = 0; c < view.cols; c += 1) close(grid[c], grid[(view.rows - 1) * view.cols + c], 1e-6);
  const s = view.length * (2.5 / view.cols);
  const y = view.width * (1.5 / view.rows - 0.5);
  close(grid[1 * view.cols + 2], heightAt(S, s, y), 1e-5);
});

test('waves too short for the picture are faded out and long ones are kept', () => {
  const sharp = waveSamples(5, 10, 801);
  const blurred = waveSamples(5, 10, 801, { pixel: 0.5 });
  const mid = (sharp.t.length - 1) / 2; // t = 0, the transverse wave, 16 m long
  close(blurred.w[mid] / sharp.w[mid], 1, 0.02); // 32 cells long
  const edge = sharp.t.length - 2; // t near 2.5: waves 2.2 m long, 4.4 cells, keep exp(-(4/4.4)^2)
  close(blurred.w[edge] / sharp.w[edge], Math.exp(-((4 / 4.4) ** 2)), 0.01);
});
