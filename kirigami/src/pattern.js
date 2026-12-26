// The finished sheet as a drawing to keep, and a pattern to print, fold and cut.

import { R, wedge, layers, open, place } from './sheet.js';

export const ACROSS = 180; // millimetres
const EDGE = R + 20;

// The first arm points straight up, as on the page.
const at = ({ x, y }) => `${(-y).toFixed(1)} ${(-x).toFixed(1)}`;
const outline = (loops) => loops.map((loop) => `M${loop.map(at).join('L')}Z`).join('');
const segments = (list) => list.map(([p, q]) => `M${at(p)}L${at(q)}`).join('');

const svg = (label, body) => {
  const size = ((ACROSS * EDGE) / R).toFixed(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}mm" height="${size}mm" `
    + `viewBox="${-EDGE} ${-EDGE} ${2 * EDGE} ${2 * EDGE}" role="img" aria-label="${label}">${body}</svg>`;
};

export function sheetSvg({ piece, arms }, color) {
  const slits = Array.from({ length: layers(arms) }, (_, k) => piece.slits.map((slit) => slit.map((p) => place(p, k, arms)))).flat();
  return svg('Paper snowflake', `<path fill="${color}" fill-rule="evenodd" d="${outline(open(piece, arms))}"/>${
    slits.length ? `<path fill="none" stroke="#fff" stroke-width="3" d="${segments(slits)}"/>` : ''}`);
}

// The whole round sheet with its creases, and on one layer of it what to cut away.
export function patternSvg({ piece, arms }) {
  const whole = wedge(arms);
  const tip = { x: 0, y: 0 };
  // Crease k starts layer k: on an A fold when k is even, on a B fold when it is odd.
  const edge = (k) => [tip, place(k % 2 ? whole.loops[0].at(-1) : { x: R, y: 0 }, k, arms)];
  const creases = Array.from({ length: layers(arms) }, (_, k) => k).filter((k) => k % arms).map(edge);
  const cuts = piece.loops.flatMap((loop) => loop.map((p, i) => [p, loop[(i + 1) % loop.length], p.side]))
    .filter(([, , side]) => side === 'cut');
  return svg('Pattern to print: a circle with its fold lines, and one slice marked with the parts to cut away', [
    `<path fill="#fff" stroke="#000" stroke-width="3" d="${outline(open(whole, arms))}"/>`,
    `<path fill="#bbb" d="${outline(whole.loops)}"/>`,
    `<path fill="#fff" fill-rule="evenodd" d="${outline(piece.loops)}"/>`,
    `<path fill="none" stroke="#000" stroke-width="2.5" stroke-dasharray="14 10" d="${segments(creases)}"/>`,
    `<path fill="none" stroke="#000" stroke-width="5" stroke-dasharray="34 12" d="${segments([edge(0), edge(arms)])}"/>`,
    `<path fill="none" stroke="#000" stroke-width="4" d="${segments([...cuts, ...piece.slits])}"/>`,
  ].join(''));
}

const HALVE = 'Fold it in half again, pattern outside.';
export const STEPS = {
  4: [HALVE, HALVE],
  5: ['Pleat the half circle into five equal slices, back and forth along the fine lines, starting by turning the patterned slice behind.'],
  6: ['Fold the half circle into thirds: the third with the pattern goes behind and the far third comes over the front.', HALVE],
  8: [HALVE, HALVE, HALVE],
};

export const steps = (arms) => [
  `Print the pattern and cut out the circle, ${ACROSS / 10} cm across.`,
  'Fold it in half along the heavy dashed line, with the pattern outside.',
  ...STEPS[arms],
  'The patterned slice is now on top. Cut along the solid lines through every layer, taking the grey parts away.',
  'Open it out and press it flat.',
];
