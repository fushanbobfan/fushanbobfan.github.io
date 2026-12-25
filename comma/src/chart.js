// A column for each key: how far from pure its three main chords are.

import { NAMES } from './tuning.js';
import { ORDER, harshness } from './keys.js';
import { tint, signed } from './wheel.js';

export const WIDE = 900;
export const TALL = 250;
const INK = '#26231f';
const MUTED = '#665f55';
const FONT = 'Georgia, "Times New Roman", serif';
const LEFT = 20;
const STEP = (WIDE - 2 * LEFT) / 12;
const FLOOR = 200;
const PER_CENT = 3.7;
const HIGHEST = 170;

// Height of a column; past 46 cents it stops at the top.
export const height = (cents) => Math.min(HIGHEST, 2 + PER_CENT * cents);

export function drawKeys(ctx, narrow, chosen) {
  ctx.fillStyle = '#f7f5ef';
  ctx.fillRect(0, 0, WIDE, TALL);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ORDER.forEach((k, i) => {
    const off = harshness(narrow, k);
    const x = LEFT + STEP * (i + 0.5);
    const tall = height(off);
    ctx.fillStyle = tint(off).fill;
    ctx.fillRect(x - 27, FLOOR - tall, 54, tall);
    if (k === chosen) {
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeRect(x - 27, FLOOR - tall, 54, tall);
    }
    ctx.fillStyle = MUTED;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(signed(off).replace('+', ''), x, FLOOR - tall - 14);
    ctx.fillStyle = INK;
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(NAMES[k], x, FLOOR + 26);
  });
}

// The key whose column or name is at x, or null beyond the ends.
export function pickKey(x) {
  const i = Math.floor((x - LEFT) / STEP);
  return ORDER[i] ?? null;
}
