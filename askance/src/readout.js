// The sentences on the page.
import { PLACE, RISE, TALL, smear, spread, widthIn } from './optics.js';
import { AWAY, CARD, STANDS } from './slant.js';

const cm = (length) => `${length.toFixed(1)} cm`;

// Whether the middle of the picture's top edge turns above the rim, for an eye straight in front.
export function overRim({ far, high }, radius) {
  const out = -smear(0.5, RISE, radius).y - radius;
  return (high * out) / (out + far - radius) > TALL;
}

export function placeText(viewer, radius) {
  const { turn, far, high } = viewer;
  if (turn === PLACE.turn && far === PLACE.far && high === PLACE.high) {
    return 'You are looking from the right place, and the picture stands upright in the mirror.';
  }
  const steep = high / far / (PLACE.high / PLACE.far);
  const found = [];
  if (Math.abs(turn) > 4) found.push(`turned and crowded towards its ${turn > 0 ? 'left' : 'right'} side`);
  if (steep > 1.08) found.push('stretched upwards');
  if (steep < 0.92) found.push('squashed flat');
  if (!found.length) return 'You are close to the right place, and the picture is nearly right.';
  const cut = Math.abs(turn) <= 4 && overRim(viewer, radius) ? ' Its top has run off over the rim of the mirror.' : '';
  return `From here the picture is ${found.join(' and ')}.${cut}`;
}

export function stretchText(radius) {
  return `The top edge of the picture is ${cm(widthIn(radius))} long in the mirror and ${cm(spread(RISE, radius))} long on the paper. `
    + `The bottom edge is ${cm(spread(0, radius))} there.`;
}

export function pathText([u, v], radius) {
  const { x, y, turned } = smear(u, v, radius);
  const swing = Math.abs((Math.atan2(turned[0], -turned[1]) * 180) / Math.PI);
  const side = swing < 0.5 ? 'at the middle' : `${Math.round(swing)}° to the ${turned[0] > 0 ? 'right' : 'left'} of the middle`;
  return `The spot in the ring lies ${cm(Math.hypot(x, y) - radius)} from the mirror on the paper. Its light meets the mirror ${cm(turned[2])} up, ${side}.`;
}

export function lyingText({ turn, high }, drawn, cut) {
  const what = cut ? 'picture' : 'paper';
  if (turn === 0 && high === drawn) return `From here the ${what} seems to stand upright on the desk.`;
  if (Math.abs(turn) <= 3) {
    if (high === drawn) return `The ${what} still seems to stand, a little off true.`;
    // From straight in front, heights are only multiplied.
    const seems = `the whole sheet would be ${cm((STANDS * high) / drawn)} tall instead of ${cm(STANDS)}`;
    return `The ${what} still seems to stand, but ${high > drawn ? 'stretched' : 'squashed'}: ${seems}.`;
  }
  return `From here the ${what} is seen for what it is, a long one lying flat.`;
}

export function fitText(scale, high) {
  const eye = `Look at it from ${cm(high * scale)} up and ${cm(AWAY * scale)} in front of the thick line.`;
  return scale === 1 ? `The one that stands up fits on the page as it is. ${eye}`
    : `The one that stands up is printed at ${Math.round(scale * 100)}% of its size to fit the page. ${eye}`;
}

export function sizeText(length, end) {
  return `The whole sheet seems ${cm(STANDS)} tall and ${cm(CARD)} wide. On the desk it is ${cm(length)} long, and ${cm(end)} wide at the far end.`;
}
