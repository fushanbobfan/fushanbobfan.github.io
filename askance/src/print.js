// The two drawings as pages to print at their true size. One unit is a centimetre.
import { PLACE, eyeAt, smear } from './optics.js';
import { outlines } from './shapes.js';
import { AWAY, corners, endOf, lay, lengthOf } from './slant.js';

// What A4 and Letter paper both hold, lying on their long side, with room for the printer's margins.
export const PAGE = { width: 26, height: 18.8 };
// Where the middle of the mirror stands on its page.
export const FOOT = { x: 13, y: 3.6 };

const path = (points) => `M${points.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join('L')}Z`;
const text = (x, y, words) => `<text x="${x}" y="${y}">${words}</text>`;
const lines = (x, y, all) => all.map((words, i) => text(x, y + i * 0.5, words)).join('');
const inked = (shapes, to) => shapes.map((shape) => (
  `<path fill="${shape.colour}" d="${outlines(shape).map((outline) => path(outline.map(to))).join('')}"/>`
)).join('');

// Five centimetres to hold a ruler against.
const ruler = (x, y) => `<path fill="none" stroke="#555" stroke-width=".03" d="M${x} ${y - 0.15}v.3m0-.15h5m0-.15v.3"/>${text(x, y + 0.55, 'This line is 5 cm long.')}`;

const page = (inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE.width}cm" height="${PAGE.height}cm" `
  + `viewBox="0 0 ${PAGE.width} ${PAGE.height}" font-family="sans-serif" font-size=".36" fill="#555">${inside}</svg>`;

export function mirrorPage(shapes, radius) {
  const eye = eyeAt(PLACE);
  const to = ([u, v]) => {
    const { x, y } = smear(u, v, radius, eye);
    return [FOOT.x + x, FOOT.y - y];
  };
  return page(
    `<circle cx="${FOOT.x}" cy="${FOOT.y}" r="${radius}" fill="none" stroke="#555" stroke-width=".03" stroke-dasharray=".2 .15"/>`
    + `<g text-anchor="middle">${lines(FOOT.x, FOOT.y, ['The mirror', `stands here, ${(2 * radius).toFixed(1)} cm`, 'across.'].slice(0, radius < 2 ? 1 : 3))}</g>`
    + lines(0.2, 0.6, ['Look from the long side', 'opposite the mirror, with', `one eye ${PLACE.high} cm up and`, `${PLACE.far} cm from the middle`, 'of the mirror.'])
    + ruler(20, 0.5)
    + inked(shapes, to),
  );
}

// How much smaller the lying picture must be to fit. Its eye comes closer by as much.
export const shrink = (high) => Math.min(1, (PAGE.width - 0.4) / lengthOf(high), (PAGE.height - 0.4) / endOf(high));

// It runs along the page, and is looked at from the left.
export function lyingPage(shapes, high, cut) {
  const scale = shrink(high);
  const to = ([x, y]) => [0.2 + y * scale, PAGE.height / 2 + x * scale];
  return page(
    (cut ? '' : `<path fill="none" stroke="#555" stroke-width=".03" d="${path(corners(high).map(to))}"/>`)
    // The line the picture stands on, to measure from.
    + `<path fill="none" stroke="#555" stroke-width=".08" d="M${corners(high).slice(0, 2).map((corner) => to(corner).map((c) => c.toFixed(3)).join(' ')).join('L')}"/>`
    + lines(0.2, 0.6, ['Look from this side, with one eye', `${(high * scale).toFixed(1)} cm up and ${(AWAY * scale).toFixed(1)} cm in front of the thick line.`])
    + ruler(0.3, PAGE.height - 1)
    + inked(shapes, ([u, v]) => to(lay(u, v, high))),
  );
}
