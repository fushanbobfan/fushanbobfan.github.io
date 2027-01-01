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
