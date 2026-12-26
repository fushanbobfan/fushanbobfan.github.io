// The packet opening like a paper fan.
//
// Each crease is a ray from the centre, alternately above and below the table. The
// angle between neighbouring rays stays that of the wedge throughout, so no layer
// ever bends or stretches: shut, all layers lie in one upright plane, and open, they
// lie side by side on the table.

import { wedgeAngle, layers } from './sheet.js';

// Crease k, a unit vector, when the packet is open by `share` (0 shut, 1 flat).
export function crease(k, arms, share) {
  const angle = wedgeAngle(arms);
  const step = share * angle;
  const flat = Math.sqrt((1 + Math.cos(angle)) / (1 + Math.cos(step)));
  const rise = Math.sqrt(Math.max(0, 1 - flat * flat)) * (k % 2 ? -1 : 1);
  // The crease that ends up pointing straight up is an A fold, as on the flat sheet.
  const turn = Math.PI / 2 + (k - 2 * Math.round(arms / 2)) * step;
  return { x: flat * Math.cos(turn), y: flat * Math.sin(turn), z: rise };
}

// Seen from the side while shut and from straight above once open.
export function seen({ x, y, z }, share) {
  const tilt = ((1 - share) * Math.PI) / 2;
  return { x: x * Math.cos(tilt) + z * Math.sin(tilt), y, depth: z * Math.cos(tilt) - x * Math.sin(tilt) };
}

// Every layer, farthest first. A point { x, y } of the wedge shows at
// x * u + y * v, and `slant` runs from 0 face on to 1 edge on.
export function fan(arms, share) {
  const angle = wedgeAngle(arms);
  const view = (k) => seen(crease(k, arms, share), share);
  return Array.from({ length: layers(arms) }, (_, k) => {
    const [a, b] = k % 2 ? [view(k + 1), view(k)] : [view(k), view(k + 1)];
    const v = { x: (b.x - a.x * Math.cos(angle)) / Math.sin(angle), y: (b.y - a.y * Math.cos(angle)) / Math.sin(angle) };
    const facing = Math.abs(a.x * v.y - a.y * v.x);
    return { k, u: { x: a.x, y: a.y }, v, depth: a.depth + b.depth, slant: Math.sqrt(Math.max(0, 1 - facing * facing)) };
  }).sort((p, q) => p.depth - q.depth);
}
