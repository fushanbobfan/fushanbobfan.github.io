// What the page says about a fall.
import { butterDown } from './fall.js';

export const degrees = (turn) => (turn * 180) / Math.PI;
const CLOSE = 10;

// How near the slice was to coming down on its other side, in degrees.
export const spare = (turn) => degrees(Math.abs(Math.asin(Math.cos(turn))));

export function landingText(spot) {
  if (spot.leaning) return `Butter side up. It has tipped by only ${Math.round(degrees(spot.turn))}° when its end meets the floor, ${spot.time.toFixed(2)} s after you let go, and still leans on the table.`;
  const side = butterDown(spot.turn) ? 'Butter side down.' : 'Butter side up.';
  const close = spare(spot.turn) < CLOSE ? ' It comes down almost on its edge, so a real slice could go either way.' : '';
  return `${side} It has turned ${Math.round(degrees(spot.turn))}° when it meets the floor, ${spot.time.toFixed(2)} s after you let go.${close}`;
}

export function edgeText({ end, slipped }, { leaning } = {}) {
  if (leaning) return 'The table is too low for the slice to come off it.';
  const start = slipped === null ? 'It slides from the start' : `It tips by ${Math.round(degrees(slipped))}° before it starts to slide`;
  const rate = (end.spin / (2 * Math.PI)).toFixed(1);
  return `${start}, and leaves the edge after ${end.time.toFixed(2)} s at ${Math.round(degrees(end.turn))}°. From then on nothing changes its spin of ${rate} turns a second.`;
}

const AXIS_WORDS = {
  out: { one: 'with its middle', unit: 'cm past the edge', digits: 2 },
  speed: { one: 'with a push of', unit: 'cm/s', digits: 0 },
  size: { one: 'if the slice is', unit: 'cm long', digits: 1 },
};

// Where along the map the butter stays up at the height that is set. `ends` are the ends of the map.
// Limits are rounded to the safe side, and a stretch too narrow to set is left out.
export function savedText(axis, found, [low, high], height) {
  const from = `From ${Math.round(height * 100)} cm`;
  const { one, unit, digits } = AXIS_WORDS[axis];
  const fine = 10 ** digits;
  const parts = found.flatMap(([a, b]) => {
    const [least, most] = [Math.ceil(a * 100 * fine - 1e-6) / fine, Math.floor(b * 100 * fine + 1e-6) / fine];
    if (a === low && b === high) return ['anywhere along this line'];
    if (least > most) return [];
    if (a === low) return [`${one} at most ${most.toFixed(digits)} ${unit}`];
    if (b === high) return [`${one} at least ${least.toFixed(digits)} ${unit}`];
    return [`${one} ${least.toFixed(digits)} to ${most.toFixed(digits)} ${unit}`];
  });
  if (!parts.length) return `${from} it lands on its butter all along this line.`;
  return `${from} the butter stays up ${parts.join(', or ')}.`;
}

export function tableText(down, many, height) {
  return `${down} of ${many} slices land on their butter from ${Math.round(height * 100)} cm, which is ${Math.round((100 * down) / many)}%.`;
}
