// Words and numbers shown on the page.

export function nm(x) {
  return `${Math.round(x)} nm`;
}

export function degrees(rad) {
  return `${Math.round((rad * 180) / Math.PI)}°`;
}

export function percent(x) {
  return `${(x * 100).toFixed(1)}%`;
}

export function hex([r, g, b]) {
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
}

// Rough colour name of light of one wavelength.
export function hueName(lambda) {
  if (lambda < 450) return 'violet';
  if (lambda < 490) return 'blue';
  if (lambda < 520) return 'cyan';
  if (lambda < 565) return 'green';
  if (lambda < 590) return 'yellow';
  if (lambda < 625) return 'orange';
  return 'red';
}

function list(ls) {
  const parts = ls.map((l) => `${hueName(l)} at ${nm(l)}`);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

// One or two sentences on why the film has the colour it has.
//   fringes: the result of fringeWavelengths
export function story(fringes) {
  const { path, flipped, dark, bright, complete } = fringes;
  const head = `Light off the back of the film falls ${nm(path)} behind light off the front`;
  const flip = flipped
    ? ', and one of the two reflections is turned over, which costs half a wave.'
    : ', and the two reflections are turned over alike.';
  if (flipped && path < 40 && !complete) {
    return `${head}${flip} That lag is a tiny fraction of any visible wave, but the two reflections are unequal in strength, so the weaker takes only part of the stronger away and the film shows a plain grey.`;
  }
  if (flipped && path < 190 && !complete) {
    return `${head}${flip} That is less than half of any visible wave, so the two reflections work against each other at every colour, least for violet and blue, the shortest waves. The film shows a pale grey with a blue cast.`;
  }
  if (flipped && path < 40) {
    return `${head}${flip} That lag is a tiny fraction of any visible wave, so the two reflections cancel at every colour and the film looks black.`;
  }
  if (flipped && path < 190) {
    return `${head}${flip} That is less than half of any visible wave, so the two reflections still mostly cancel. They cancel least for violet and blue, the shortest waves, so the film shows a grey with a blue cast that brightens as the film thickens.`;
  }
  if (dark.length >= 5) {
    const weakened = complete ? 'cancel' : 'are weakened';
    return `${head}${flip} So many narrow bands ${weakened} (${dark.length} across the visible range) that what is left mixes back towards white.`;
  }
  let out = `${head}${flip}`;
  const cancel = complete ? 'cancel' : 'partly cancel, being unequal in strength,';
  if (dark.length) out += ` The two ${cancel} for ${list(dark)}.`;
  else out += ' No visible colour is cancelled.';
  if (bright.length) out += ` They add up for ${list(bright)}.`;
  return out;
}

export function duration(seconds) {
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 1 : 0)} s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds - 60 * m);
  if (m < 60) return s === 60 ? `${m + 1} min 0 s` : `${m} min ${s} s`;
  const h = Math.floor(m / 60);
  return `${h} h ${m - 60 * h} min`;
}

// A sentence on the stage the draining film has reached.
//   foot: thickness at the bottom of the frame (nm); black: fraction of the
//   frame that is black film; done: the run has stopped
export function drainStory({ foot, black, done }) {
  if (done) {
    return 'Three quarters of the film is black now, and the run stops here. Black film is the last stage a draining soap film reaches before it bursts.';
  }
  if (foot > 1500) {
    return 'The film is freshly drawn and still thick near its foot, where it shows only pale, washed-out colours. Near the top it is already thin enough for strong colour.';
  }
  if (black > 0.005) {
    return 'The top has drained so thin that the two reflections cancel at every colour: black film. Its lower edge is sharp because a film this thin snaps to a steady black thickness instead of thinning smoothly.';
  }
  return 'The colour bands slide down and spread apart as the film thins. Near the top the film is thin enough for the first white and yellow, the colours that come just before black.';
}
