// The sentences under the pictures.

import { copies, folds, layers, open, count } from './sheet.js';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const number = (n) => WORDS[n] ?? String(n);
const some = (n, thing) => `${number(n)} ${thing}${n === 1 ? '' : 's'}`;

export function scrapText({ scraps, slit, cuts, arms }) {
  if (!cuts.length) return `The packet is ${number(layers(arms))} layers thick. Nothing has been cut yet.`;
  if (slit) return 'The scissors stopped inside the paper, so nothing came off. Start another cut at an edge and run it into the slit.';
  if (!scraps.length) return 'That line cut nothing off.';
  if (scraps.length > 1) {
    const all = scraps.reduce((sum, scrap) => sum + copies(scrap, arms), 0);
    return `That line freed ${some(scraps.length, 'bit')} of the packet, ${all} separate scraps once every layer is opened.`;
  }
  const n = copies(scraps[0], arms);
  if (n === 1) return 'The scrap reaches both folds, so its layers are joined all the way round: it opens into a single piece.';
  if (n === arms) return `The scrap lies on one fold, where the layers are joined in pairs: ${number(n)} scraps, and each opens into its own mirror image.`;
  return `The scrap touches no fold, so every layer comes away on its own: ${number(n)} scraps, half of them mirror images of the other half.`;
}

export function sheetText({ piece, arms }) {
  const { pieces, holes } = count(open(piece, arms));
  if (pieces === 1) return `The sheet opens in one piece, with ${some(holes, 'hole')}.`;
  const { A, B } = folds(piece);
  const lost = A || B ? 'One fold has been cut away from end to end, and that fold held it together'
    : 'Both folds have been cut away from end to end, and nothing holds the layers together';
  return `The sheet falls into ${number(pieces)} pieces. ${lost}.`;
}
