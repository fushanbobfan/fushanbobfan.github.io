import { G, KELVIN, transverseWavelength } from './wave.js';

export const KELVIN_DEG = (KELVIN * 180) / Math.PI;

// The boat's speed from its length and its Froude number.
export const speedOf = ({ length, froude }) => froude * Math.sqrt(G * length);

const round = (x, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
};

// A length in metres, or centimetres below one metre.
export function metres(x) {
  if (x < 1) return `${round(x * 100)} cm`;
  if (x < 10) return `${round(x, 1)} m`;
  return `${round(x)} m`;
}

export function speedText(U) {
  const kmh = U * 3.6;
  const knots = U / 0.514444;
  const ms = U < 10 ? round(U, 1) : round(U);
  return `${ms} m/s (${round(kmh, kmh < 10 ? 1 : 0)} km/h, ${round(knots, knots < 10 ? 1 : 0)} knots)`;
}

export function lengthText(length) {
  return metres(length);
}

export function froudeText(froude) {
  return froude.toFixed(2);
}

// One paragraph on the wake now on screen.
export function story(settings, brightest) {
  const U = speedOf(settings);
  const lambda = transverseWavelength(U);
  const hulls = lambda / settings.length;
  const hullWord = hulls < 1.05 && hulls > 0.95 ? 'about one hull length' : `${round(hulls, 1)} hull lengths`;
  const lead = `A ${metres(settings.length)} hull at ${speedText(U)} moves at a Froude number of ${froudeText(settings.froude)}. `
    + `The waves that lie square across its track behind it are ${metres(lambda)} from crest to crest, ${hullWord}. `
    + `The wake reaches out to ${round(KELVIN_DEG, 1)}° on each side of its track, as it would at any speed`;
  if (brightest >= KELVIN_DEG - 2.5) {
    return `${lead}, and the waves stand tallest along that edge, ${round(brightest, 1)}° out.`;
  }
  return `${lead}, but the tallest waves now lie only ${round(brightest, 1)}° out, so seen from the air the wake looks narrower than that.`;
}

// One sentence on the wave followed in the circle construction.
export function constructionText(thetaDeg, seenDeg) {
  const theta = (thetaDeg * Math.PI) / 180;
  const share = Math.cos(theta);
  const start = thetaDeg === 0
    ? "Square across the track, the wave runs at the boat's own speed and its crest has kept up with the boat"
    : `Turned by ${round(thetaDeg)}°, the wave runs at ${round(share, 2)} of the boat's speed`;
  const edge = Math.abs(seenDeg - KELVIN_DEG) < 0.05
    ? ', on the edge of the wedge: waves turned about 35° are the ones whose energy gets furthest out.'
    : '.';
  return `${start}. Its energy, at half that speed, is seen from the boat ${round(seenDeg, 1)}° off the track${edge}`;
}

// What the chart of arm angle against speed shows, once all its points are in.
export function armsText(points, fit, drop) {
  if (points.length === 0) return '';
  const slow = points.filter((p) => p.froude < drop.to);
  const lo = Math.min(...slow.map((p) => p.angle));
  const hi = Math.max(...slow.map((p) => p.angle));
  return `Up to a Froude number of ${drop.from.toFixed(1)} the bright arms stay between ${round(lo, 1)}° and ${round(hi, 1)}°, just inside the edge of the wedge. `
    + `Between ${drop.from.toFixed(1)} and ${drop.to.toFixed(1)} they jump in by ${round(drop.drop, 1)}°, where a ridge nearer the track grows taller than the one at the edge, `
    + `and from there on they close in roughly as ${round(fit)}° divided by the Froude number.`;
}
