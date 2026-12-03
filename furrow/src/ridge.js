import { heightAt, transverseWavelength, waveSamples } from './wave.js';

// How much the water moves along a ray at angle phi (radians) from the track:
// the mean square height between 8 and 12 transverse wavelengths behind the boat.
export function rayEnergy(samples, lambda, phi) {
  let sum = 0;
  let n = 0;
  for (let R = 8 * lambda; R <= 12 * lambda + 1e-9; R += lambda / 20) {
    const h = heightAt(samples, R * Math.cos(phi), R * Math.sin(phi));
    sum += h * h;
    n += 1;
  }
  return sum / n;
}

// The wake seen from the air: how strongly the water moves along each ray from
// `from` to `to` degrees off the track, and the angle of the brightest ray. The
// first few degrees, where the transverse waves cross the track, are left out so
// the angle found is that of the bright arms of the V.
export function ridgeProfile(U, L, { from = 3, to = 30, step = 0.5, count = 1201 } = {}) {
  const samples = waveSamples(U, L, count);
  const lambda = transverseWavelength(U);
  const angles = [];
  const energy = [];
  for (let deg = from; deg <= to + 1e-9; deg += step) {
    angles.push(deg);
    energy.push(rayEnergy(samples, lambda, (deg * Math.PI) / 180));
  }
  let best = 0;
  for (let i = 1; i < energy.length; i += 1) if (energy[i] > energy[best]) best = i;
  return { angles, energy, brightest: angles[best] };
}
