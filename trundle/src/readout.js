// The sentences under the picture.
import { heights } from './road.js';

const NOTES = {
  round: 'A round wheel is the one whose road is flat.',
  triangle: 'The humps fit the sides and the dips fit the corners, and still it cannot go: each corner catches the hump beside its dip on the way in and again on the way out.',
  square: 'Each hump is a catenary, the curve of a hanging chain turned upside down, as long as one side of the square. The humps meet at a right angle, just right for a corner to drop into.',
  pentagon: 'Five humps a turn, each an upside-down hanging chain as long as one side. They are lower than the square’s.',
  hexagon: 'Six low humps a turn. With more and more sides the road flattens out, and the wheel turns into a round one.',
  oval: 'Two humps a turn: the road comes up whenever the ellipse stands on a flat side.',
  focus: 'Put the axle at one focus of an ellipse and the road is a pure sine wave.',
  offset: 'The wheel is perfectly round. Only its axle is out of place, and that alone calls for a hilly road.',
  clover: 'On flat ground a clover bridges its own hollows. On its road, humps reach up into them.',
};

export const noteText = (key) => NOTES[key] ?? '';

const percent = (share) => `${Math.round(share * 100)}%`;

export function rideText(wheel, { flat, cut }) {
  if (flat) {
    const height = heights(wheel);
    const [low, high] = [Math.min(...height), Math.max(...height)];
    const share = (high - low) / low;
    if (share < 0.005) return 'On flat ground the axle stays level.';
    return `On flat ground the axle climbs ${percent(share)} above its lowest point and drops back, and the water in the glass swings with it.`;
  }
  if (cut) {
    return 'The wheel cannot really pass: part of it has to be inside the road. A red ring marks each place where the two overlap.';
  }
  return 'The axle runs dead level, because the wheel always touches the road straight below it.';
}

export function paceText(wheel, { flat }) {
  if (flat) return '';
  const ratio = Math.max(...wheel) / Math.min(...wheel);
  if (ratio < 1.005) return 'At a steady speed the wheel turns steadily too.';
  return `Level does not mean even: at a steady speed the wheel turns ${ratio.toFixed(2)} times as fast where the rim is nearest the axle as where it is farthest.`;
}
