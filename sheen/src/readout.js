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
  if (flipped && path < 40) {
    return `${head}${flip} That lag is a tiny fraction of any visible wave, so the two reflections cancel at every colour and the film looks black.`;
  }
  if (flipped && path < 190) {
    return `${head}${flip} That is less than half of any visible wave, so the two reflections still mostly cancel. They cancel least for violet and blue, the shortest waves, so the film shows a grey with a blue cast that brightens as the film thickens.`;
  }
  if (dark.length >= 5) {
    return `${head}${flip} So many narrow bands cancel (${dark.length} across the visible range) that what is left mixes back towards white.`;
  }
  let out = `${head}${flip}`;
  const cancel = complete ? 'cancel' : 'partly cancel, being unequal in strength,';
  if (dark.length) out += ` The two ${cancel} for ${list(dark)}.`;
  else out += ' No visible colour is cancelled.';
  if (bright.length) out += ` They add up for ${list(bright)}.`;
  return out;
}
