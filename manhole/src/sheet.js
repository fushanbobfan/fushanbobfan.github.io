// A cover and its hole at their true size, to cut out of card. One unit is a centimetre.
import { HOLE } from './cover.js';
import { pointOn } from './shape.js';

export const SHEET = { width: 18, height: 12, wide: 8 };

const put = ([x, y], size, [cx, cy]) => `${(cx + x * size).toFixed(3)} ${(cy - y * size).toFixed(3)}`;

export function edgePath(shape, size, at) {
  const parts = shape.arcs.map((arc, i) => {
    const start = `${i ? 'L' : 'M'}${put(pointOn(arc, arc.from), size, at)}`;
    const radius = (arc.r * size).toFixed(3);
    return arc.r > 1e-9 ? `${start}A${radius} ${radius} 0 0 0 ${put(pointOn(arc, arc.to), size, at)}` : start;
  });
  return `${parts.join('')}Z`;
}

// Halfway between the furthest points each way, so that a shape sits in the middle of its half.
export function sheet(shape, reaches) {
  const [left, right, low, high] = reaches;
  const middle = (x, size) => [x - ((left + right) / 2) * size, 5.2 + ((low + high) / 2) * size];
  const { width, height, wide } = SHEET;
  const text = (x, y, words) => `<text x="${x}" y="${y}">${words}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}cm" height="${height}cm" viewBox="0 0 ${width} ${height}" `
    + 'font-family="sans-serif" font-size=".36" fill="#444">'
    + `<g fill="none" stroke="#444" stroke-width=".03"><path d="${edgePath(shape, wide, middle(4.5, wide))}"/>`
    + `<path d="${edgePath(shape, wide * HOLE, middle(13.5, wide * HOLE))}"/><path d="M0.5 11.2v.3m0-.15h5m0-.15v.3"/></g>`
    + `<g text-anchor="middle">${text(4.5, 10.3, 'The cover: cut it out.')}${text(13.5, 10.3, 'The hole: cut it out of the card and keep the card.')}</g>`
    + `${text(5.8, 11.5, 'This line is 5 cm long. If it is not, print at 100%.')}</svg>`;
}
