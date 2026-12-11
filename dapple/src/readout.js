// Words and numbers for the page: lengths, heights and the sentence that
// says what the spot is and why.

import { sunImage, sunToGap, heightForRatio, visibleShare } from './optics.js';

export function formatLength(m) {
  if (!(m > 0)) return '0 mm';
  if (m < 0.01) return `${Math.max(1, Math.round(m * 1000))} mm`;
  if (m < 0.1) return `${(m * 100).toFixed(1)} cm`;
  if (m < 1) return `${Math.round(m * 100)} cm`;
  if (m < 10) return `${m.toFixed(1)} m`;
  return `${Math.round(m)} m`;
}

// Height slider: 0…120 in steps of one fortieth of a decade, 2 cm to 20 m.
export const MAX_HEIGHT = 20;
export const heightFromSlider = (v) => 0.02 * 10 ** (Number(v) / 40);
export const sliderFromHeight = (h) => Math.round(40 * Math.log10(h / 0.02));

export function formatPercent(share) {
  const p = share * 100;
  if (p >= 99.5) return '100%';
  if (p >= 10) return `${Math.round(p)}%`;
  if (p >= 1) return `${p.toFixed(1)}%`;
  return `${p.toFixed(2)}%`;
}

export function formatEclipse(magnitude) {
  return magnitude > 0 ? `${Math.round(magnitude * 100)}% of the Sun's width covered` : 'none';
}

// The regime the spot is in, from the ratio of the Sun's image to the gap.
export function regime(ratio) {
  if (ratio < 0.25) return 'gap';
  if (ratio < 1) return 'soft';
  if (ratio < 4) return 'between';
  return 'sun';
}

export function sunShape(elevation, eclipse) {
  if (eclipse > 0) return 'a crescent';
  if (elevation < 75) return 'an oval';
  return 'round';
}

// How bright the middle of a spot that still has the gap's shape is.
export function brightness(peak, eclipse) {
  if (peak > 0.995) return ', in full sunlight';
  const share = visibleShare(eclipse);
  if (eclipse > 0 && peak >= 0.98 * share) {
    return `, lit to ${formatPercent(peak)} of open sunlight: all that the uncovered part of the Sun gives`;
  }
  return `, but even its brightest point gets only ${formatPercent(peak)} of open sunlight`;
}

export function story({ gap, height, elevation, eclipse, stats }) {
  if (!(gap.area > 0)) return 'The gap is closed, so no sunlight gets through. Paint a gap in the leaves.';
  const image = sunImage(height, elevation);
  const ratio = sunToGap(height, elevation, gap);
  const stretched = elevation < 75
    ? `, stretched to ${formatLength(2 * image.along)} long because the light comes in at a slant`
    : '';
  const parts = [
    `A gap ${formatLength(gap.width)} by ${formatLength(gap.length)}, ${formatLength(height)} above the ground.`,
    `Every point of it lets through a picture of the Sun ${formatLength(2 * image.across)} across${stretched}.`,
  ];
  const kind = regime(ratio);
  // The gap's narrow way can be smaller than the Sun's picture even while
  // its long way is not; a slant stretches the picture along the Sun's
  // direction too.
  const narrow = Math.max((2 * image.across) / gap.width, (2 * image.along) / gap.length);
  const lit = brightness(stats.peak, eclipse);
  if ((kind === 'gap' || kind === 'soft') && narrow >= 1) {
    parts.push(
      "That is smaller than the gap's long way but not its narrow way, so the spot keeps the gap's length " +
      `and is smeared across to the Sun's width${lit}.`,
    );
  } else if (kind === 'gap') {
    parts.push(`That is far smaller than the gap, so the spot is a sharp copy of the gap${lit}.`);
  } else if (kind === 'soft') {
    parts.push(`That is smaller than the gap, so the spot keeps the gap's shape with soft edges${lit}.`);
  } else if (kind === 'between') {
    parts.push('That is about as big as the gap, so the corners round off: the spot is half gap, half Sun.');
  } else {
    const times = ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1);
    parts.push(
      `That is ${times} times the gap, so the spot is a picture of the Sun: ${sunShape(elevation, eclipse)}, ` +
      `and dim, getting ${formatPercent(stats.peak)} of open sunlight at its brightest.`,
    );
  }
  if (kind !== 'sun') {
    const turn = eclipse > 0 ? 'becomes a crescent' : 'turns round';
    const needed = heightForRatio(4, elevation, gap);
    parts.push(needed <= MAX_HEIGHT
      ? `Raise the gap to about ${formatLength(needed)} and the spot ${turn}.`
      : `The spot ${turn} only with the gap about ${formatLength(needed)} up, higher than most trees.`);
  }
  return parts.join(' ');
}

// The floor under a whole canopy whose gaps are mostly 1 to 4 cm across,
// about 2 cm for a typical one.
export function canopyStory({ height, elevation, eclipse, spots, peak, mean }) {
  const image = sunImage(height, elevation);
  const d = 2 * image.across;
  const picture = `At ${formatLength(height)} the Sun's picture from each point of a gap is ${formatLength(d)} across`;
  const shape = eclipse > 0 ? 'crescents' : elevation < 75 ? 'ovals' : 'round';
  const suns = shape === 'round' ? 'round pictures of the Sun' : `pictures of the Sun, ${shape}`;
  // A typical gap is about 2 cm: the same quarter, one and four times that
  // mark the steps used for a single gap. A slant stretches the picture
  // along the Sun's direction, so the long side decides when shapes blur.
  const long = 2 * image.along;
  const smear = long > 0.02 && long > 2 * d ? ', though the slanting light smears them out towards the Sun' : '';
  let what;
  if (long < 0.005) {
    what = `${picture}, smaller than nearly every gap, so the spots on the floor are the gaps' own shapes.`;
  } else if (d < 0.02) {
    what = `${picture}, smaller than most gaps, so most spots keep their gap's shape with soft edges${smear}.`;
  } else if (d < 0.08) {
    what = `${picture}, as big as a typical gap or up to four times bigger: the small gaps already cast ${suns}, the bigger ones still show their corners.`;
  } else if (d < 0.16) {
    what = `${picture}, four times a typical gap, so most spots are ${suns}, and spots from neighbouring gaps run together.`;
  } else {
    what = `${picture}, four times even the largest gaps, so every spot is a picture of the Sun${shape === 'round' ? ', round' : `, all ${shape}`}, and spots from neighbouring gaps run together.`;
  }
  const counted = spots === 1 ? '1 patch' : `${spots} patches`;
  return `${what} The floor shows ${counted} lit to at least half its brightest point, which gets ${formatPercent(peak)} of open sunlight; on average the floor gets ${formatPercent(mean)}, the same at any height.`;
}
