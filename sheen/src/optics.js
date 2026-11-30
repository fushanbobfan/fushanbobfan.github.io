// Reflection from a thin transparent film between two media, from the Fresnel
// equations and the sum of all the waves bouncing inside the film (Airy).
// Lengths are in nanometres and angles in radians.

// Angle of the ray inside a medium of index n, by Snell's law, for a ray
// arriving at angle theta in a medium of index n0. Returns NaN past the
// critical angle.
export function refractedCos(n0, theta, n) {
  const s = (n0 * Math.sin(theta)) / n;
  if (s > 1) return NaN;
  return Math.sqrt(1 - s * s);
}

// Fresnel amplitude reflection coefficients for light going from medium i
// into medium j, given the cosines of the angles in each.
export function fresnel(ni, cosi, nj, cosj) {
  const rs = (ni * cosi - nj * cosj) / (ni * cosi + nj * cosj);
  const rp = (nj * cosi - ni * cosj) / (nj * cosi + ni * cosj);
  return { rs, rp };
}

// Reflectance of one polarization, given the two interface coefficients and
// the round-trip phase phi inside the film. Both coefficients are real
// because no medium absorbs and nothing is past the critical angle, so
// |r|^2 has the closed form below.
export function airy(r01, r12, phi) {
  const c = Math.cos(phi);
  const num = r01 * r01 + r12 * r12 + 2 * r01 * r12 * c;
  const den = 1 + r01 * r01 * r12 * r12 + 2 * r01 * r12 * c;
  return num / den;
}

// The round-trip phase for a film of index n1 and thickness d (nm) at
// wavelength lambda (nm), with the ray inside at angle whose cosine is cos1.
export function roundTripPhase(n1, d, cos1, lambda) {
  return (4 * Math.PI * n1 * d * cos1) / lambda;
}

// Interface coefficients for a film setup at one viewing angle. They do not
// depend on wavelength (no dispersion), so callers compute them once.
//   film: { above, film, below } refractive indices
//   theta: angle of the incoming light from the film's normal, in `above`
export function interfaces(film, theta) {
  const cos0 = Math.cos(theta);
  const cos1 = refractedCos(film.above, theta, film.film);
  const cos2 = refractedCos(film.above, theta, film.below);
  if (!Number.isFinite(cos1) || !Number.isFinite(cos2)) {
    throw new RangeError('angle past the critical angle');
  }
  const top = fresnel(film.above, cos0, film.film, cos1);
  const bottom = fresnel(film.film, cos1, film.below, cos2);
  return { cos1, s: [top.rs, bottom.rs], p: [top.rp, bottom.rp] };
}

// Reflectance for unpolarized light: the mean of the s and p reflectances.
export function reflectance(film, theta, d, lambda, iface = interfaces(film, theta)) {
  const phi = roundTripPhase(film.film, d, iface.cos1, lambda);
  return 0.5 * (airy(iface.s[0], iface.s[1], phi) + airy(iface.p[0], iface.p[1], phi));
}

// The largest reflectance the film can reach at any thickness, for
// unpolarized light. Each polarization's reflectance is a function of
// cos(phi) alone. When the two peak at the same phase (always for a film with
// the same medium on both sides) the answer is the mean of their peaks;
// otherwise the mean is searched over cos(phi).
export function peakReflectance(film, theta) {
  const iface = interfaces(film, theta);
  const at = (c) => 0.5 * (airy(iface.s[0], iface.s[1], Math.acos(c)) + airy(iface.p[0], iface.p[1], Math.acos(c)));
  let best = Math.max(at(-1), at(1));
  const n = 4000;
  let bestC = 0;
  for (let i = 0; i <= n; i++) {
    const c = -1 + (2 * i) / n;
    const r = at(c);
    if (r > best) {
      best = r;
      bestC = c;
    }
  }
  // Refine an interior peak by golden-section search around the best sample.
  if (best > Math.max(at(-1), at(1))) {
    let a = Math.max(-1, bestC - 2 / n);
    let b = Math.min(1, bestC + 2 / n);
    const k = (Math.sqrt(5) - 1) / 2;
    for (let i = 0; i < 60; i++) {
      const c1 = b - k * (b - a);
      const c2 = a + k * (b - a);
      if (at(c1) > at(c2)) b = c2;
      else a = c1;
    }
    best = Math.max(best, at((a + b) / 2));
  }
  return best;
}

// True when the two reflections have equal strength in both polarizations,
// so the film's darkest wavelengths reflect nothing at all.
export function cancelsCompletely(film, theta) {
  const { s, p } = interfaces(film, theta);
  const eq = ([a, b]) => Math.abs(Math.abs(a) - Math.abs(b)) < 1e-12;
  return eq(s) && eq(p);
}

// Wavelengths in [lo, hi] where the two reflections are opposite (dark) and
// in step (bright), in nm, from the optical path difference 2 n d cos(theta1)
// and whether one reflection is turned over. At a dark wavelength the
// reflectance is at its least: zero only when the two reflections are equally
// strong (`complete`).
export function fringeWavelengths(film, theta, d, lo = 380, hi = 780) {
  const iface = interfaces(film, theta);
  const path = 2 * film.film * d * iface.cos1;
  // Opposite signs of the s coefficients mean one reflection is flipped.
  const flipped = iface.s[0] * iface.s[1] < 0;
  const dark = [];
  const bright = [];
  for (let m = 1; m < 200; m++) {
    const whole = path / m;
    const half = path / (m - 0.5);
    if (whole >= lo && whole <= hi) (flipped ? dark : bright).push(whole);
    if (half >= lo && half <= hi) (flipped ? bright : dark).push(half);
    if (whole < lo && half < lo) break;
  }
  dark.sort((a, b) => a - b);
  bright.sort((a, b) => a - b);
  return { path, flipped, dark, bright, complete: cancelsCompletely(film, theta) };
}

export const SOAP_FILM = Object.freeze({ above: 1, film: 1.33, below: 1 });
