// Labels and the sentence under the controls.

const trim = (s) => s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

export function seconds(t) {
  return `${t.toFixed(3)} s`;
}

export function grams(kg) {
  return `${Math.round(kg * 1000)} g`;
}

export function metres(m) {
  return m >= 1 ? `${m.toFixed(2)} m` : `${trim((m * 100).toFixed(1))} cm`;
}

export function cm(m) {
  return `${trim((m * 100).toFixed(1))} cm`;
}

export function stiffness(k) {
  return `${trim(k.toFixed(2))} N/m`;
}

export function speed(v) {
  return `${v.toFixed(2)} m/s`;
}

// What is happening now, in one or two sentences.
export function story(phase, info) {
  const weighted = info.weight > 0;
  if (phase === 'hanging') {
    return 'Hanging from the hand. Each part of the spring holds up everything below it, so the coils '
      + (weighted
        ? `are pulled far apart near the top and less so at the bottom, which holds only the ${grams(info.weight)} weight.`
        : 'are pulled far apart near the top and lie almost closed at the bottom.');
  }
  if (phase === 'falling') {
    return `Let go ${seconds(info.t)} ago. The coils close up from the top into a falling lump `
      + `(${info.lump} of ${info.coils} coils so far). Below the lump nothing has changed yet: `
      + (weighted ? 'the bottom and the weight have not moved.' : 'the bottom has not moved.');
  }
  if (phase === 'together') {
    return `The lump reached the bottom ${seconds(info.collapse)} after the hand let go. `
      + 'Until then the bottom hung still; now the closed spring falls as one piece.';
  }
  return `The ${info.weight > 0 ? 'weight' : 'spring'} hit the floor ${seconds(info.t)} after the hand let go.`;
}

export function compare(c) {
  const times = c.topDrop / c.ballDrop;
  return `In those ${seconds(c.collapse)} the top falls ${metres(c.topDrop)}, `
    + `${times.toFixed(1)} times as far as a ball let go beside it (${metres(c.ballDrop)}).`;
}
