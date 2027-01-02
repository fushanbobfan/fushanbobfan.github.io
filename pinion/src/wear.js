// The right wheel, held still, with the teeth that a chipped tooth has struck, and the table of all pairs.
import { gear, outline } from './gear.js';
import { again, met, struck } from './hunt.js';

export const WEAR = { width: 1000, height: 440, wheel: { x: 225, y: 220, r: 205 }, table: { x: 520, y: 34, width: 460, height: 380 } };

// The corner and the size of the squares of the table, one column for each tooth of the right wheel.
export function squares(a, b) {
  const { x, y, width, height } = WEAR.table;
  const size = Math.min(width / b, height / a);
  return { size, x: x + (width - size * b) / 2, y: y + (height - size * a) / 2 };
}

export function drawWear(ctx, { a, b, gone }, colours) {
  const { width, height, wheel: place } = WEAR;
  ctx.fillStyle = colours.ground;
  ctx.fillRect(0, 0, width, height);

  const wheel = gear(b, 'curved');
  const scale = place.r / wheel.tip;
  const spot = (r, angle) => [place.x + r * scale * Math.sin(angle), place.y - r * scale * Math.cos(angle)];
  const hits = struck(a, b, gone);
  const sore = new Set(hits);
  ctx.lineWidth = 1.2;
  for (let n = 0; n < b; n += 1) {
    ctx.beginPath();
    outline(wheel).forEach(([r, angle], k) => (k ? ctx.lineTo(...spot(r, n * wheel.step + angle)) : ctx.moveTo(...spot(r, n * wheel.step + angle))));
    ctx.closePath();
    ctx.fillStyle = sore.has(n) ? colours.touch : colours.right;
    ctx.strokeStyle = colours.rightEdge;
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(place.x, place.y, wheel.root * scale, 0, 2 * Math.PI);
  ctx.fillStyle = colours.lens;
  ctx.fill();
  ctx.stroke();

  // From each tooth that was struck to the next one.
  ctx.beginPath();
  hits.forEach((n, k) => (k ? ctx.lineTo(...spot(wheel.root * 0.97, n * wheel.step)) : ctx.moveTo(...spot(wheel.root * 0.97, 0))));
  if (gone >= again(a, b)) ctx.closePath();
  ctx.strokeStyle = colours.touch;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const { size, x, y } = squares(a, b);
  ctx.fillStyle = colours.lens;
  ctx.fillRect(x, y, size * b, size * a);
  const gap = Math.min(1, size * 0.12);
  for (const [left, right] of met(a, b, gone)) {
    ctx.fillStyle = left === 0 ? colours.touch : colours.right;
    ctx.fillRect(x + right * size + gap, y + left * size + gap, size - 2 * gap, size - 2 * gap);
  }
  ctx.strokeStyle = colours.rightEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, size * b, size * a);
  ctx.fillStyle = colours.words;
  ctx.font = '20px Candara, Optima, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('teeth of the right wheel', x + (size * b) / 2, y - 10);
  ctx.save();
  ctx.translate(x - 12, y + (size * a) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('teeth of the left wheel', 0, 0);
  ctx.restore();
}
