import { heightAt, viewLength, waveSamples } from './wave.js';

// How much the water moves along a ray at angle phi (radians) from the track:
// the mean square height between `near` and `far` behind the boat, measured
// along the track as the picture's columns are.
export function rayEnergy(samples, phi, near, far) {
  let sum = 0;
  let n = 0;
  const step = (far - near) / 80;
  const slope = Math.tan(phi);
  for (let i = 0; i <= 80; i += 1) {
    const s = near + i * step;
    const h = heightAt(samples, s, s * slope);
    sum += h * h;
    n += 1;
  }
  return sum / n;
}

// The wake seen from the air: how strongly the water moves along each ray from
// `from` to `to` degrees off the track, over the far part of the picture (from
// 60% of its length to its end), and the angle of the brightest ray. The waves
// are the same as in the picture, faded the same way when `pixel` is given.
// The first few degrees, where the transverse waves cross the track, are left
// out so the angle found is that of the bright arms of the V.
export function ridgeProfile(U, L, {
  from = 3, to = 30, step = 0.5, count = 1201, cols = 480, pixel = 0,
} = {}) {
  const samples = waveSamples(U, L, count, { pixel });
  const far = viewLength(U, L, cols);
  const near = 0.6 * far;
  const angles = [];
  const energy = [];
  for (let deg = from; deg <= to + 1e-9; deg += step) {
    angles.push(deg);
    energy.push(rayEnergy(samples, (deg * Math.PI) / 180, near, far));
  }
  let best = 0;
  for (let i = 1; i < energy.length; i += 1) if (energy[i] > energy[best]) best = i;
  return { angles, energy, brightest: angles[best], peak: refinePeak(angles, energy, best), near, far };
}

// The top of the parabola through the brightest sample and its two neighbours,
// so a curve of the angle against speed is not stepped by the sampling.
export function refinePeak(angles, energy, i) {
  if (i <= 0 || i >= energy.length - 1) return angles[i];
  const [a, b, c] = [energy[i - 1], energy[i], energy[i + 1]];
  const bend = a - 2 * b + c;
  if (bend >= 0) return angles[i];
  const shift = (0.5 * (a - c)) / bend;
  return angles[i] + shift * (angles[i + 1] - angles[i]);
}
