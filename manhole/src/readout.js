import { width } from './shape.js';
import { roll } from './roll.js';
import { trial } from './cover.js';

// A cover 60 cm across.
export const SIZE = 60;
const cm = (value, digits = 1) => `${(value * SIZE).toFixed(digits)} cm`;
const degrees = (angle) => Math.round((angle * 180) / Math.PI);

export const isEven = (shape) => shape.arcs.length !== 4;

export function shapeText(shape) {
  const saved = Math.round((1 - shape.area / (Math.PI / 4)) * 100);
  const area = `${Math.round(shape.area * SIZE * SIZE)} cm²`;
  if (!isEven(shape)) {
    return `The square is ${cm(1, 0)} wide along a side and ${cm(Math.SQRT2)} along a diagonal. Its edge is ${cm(shape.length)} long and it covers ${area}.`;
  }
  const less = saved > 0 ? `, ${saved}% less than a circle as wide` : '';
  return `This one is ${cm(1, 0)} wide whichever way you measure. Its edge is ${cm(shape.length)} long and it covers ${area}${less}.`;
}

export function coverText(shape, stood, way) {
  const { cover, hole, falls } = trial(shape, stood, way);
  const sizes = `Stood like this the cover is ${cm(cover)} wide, and the hole is ${cm(hole)} long at most in that direction.`;
  if (falls) return `It falls in. ${sizes}`;
  return isEven(shape) ? `It cannot fall in. ${sizes} Turn either of them: neither number changes.` : `It does not fall in this way. ${sizes}`;
}

export function rollText(shape, turned) {
  const { top } = roll(shape, turned);
  if (isEven(shape)) return `The plank is ${cm(top)} up, as it is all the way.`;
  return `The plank is ${cm(top)} up. It goes up and down by ${cm(Math.SQRT2 - 1)} every quarter turn.`;
}

export const widthText = (shape, stood) => `${degrees(stood)}°, ${cm(width(shape, stood))} wide`;
export const angleText = (angle) => `${degrees(angle)}°`;

const percent = (part) => `${(part * 100).toFixed(1)}%`;

// `part` is the share of the square that a full turn cuts.
export function drillText(shape, turned, part) {
  if (!isEven(shape)) return 'A square bit fills the square and cannot turn in it at all.';
  if (shape.area > Math.PI / 4 - 1e-9) return `A round bit cuts ${percent(part)} of the square, however long it turns.`;
  const enough = Math.ceil((shape.again * 180) / Math.PI - 1e-6);
  const so = angleText(turned);
  if (turned < shape.again - 1e-9) return `Turned ${so}, and still cutting. The bit touches all four sides.`;
  return `Turned ${so}. After ${enough}° there is nothing more to cut: ${percent(part)} of the square is gone. A round bit cuts ${percent(Math.PI / 4)}.`;
}

export function ownText(count) {
  return `Each of the ${count} lines is ${cm(1, 0)} long, wherever you put the corners.`;
}
export const STUCK = 'The orange corner can go no further that way.';
