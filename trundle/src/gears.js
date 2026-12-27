// The road bent into a ring: two wheels on fixed axles that roll on each other without slipping.
import { N, STEP, TURN, radiusAt, wrap } from './wheel.js';
import { TOUCH } from './clearance.js';

// The rims meet on the line between the axles, so the radii there always add up to the gap,
// and equal lengths of rim go by: the partner turns by r / (gap - r) times as much.
function turning(wheel, gap) {
  const pace = (i) => wheel[wrap(i)] / (gap - wheel[wrap(i)]);
  const turned = new Float64Array(N + 1);
  for (let i = 0; i < N; i += 1) turned[i + 1] = turned[i] + (STEP * (pace(i) + pace(i + 1))) / 2;
  return turned;
}

// The partner that goes round once for every `laps` turns of the wheel. Its rim closes only if
// one turn of the wheel takes it an exact share of the way, which fixes the gap.
export function partnerFor(wheel, laps) {
  const share = TURN / laps;
  const longest = Math.max(...wheel);
  let low = longest;
  let high = longest * (laps + 1) + 1;
  for (let k = 0; k < 50; k += 1) {
    const middle = (low + high) / 2;
    if (turning(wheel, middle)[N] > share) low = middle;
    else high = middle;
  }
  return { wheel, gap: high, turned: turning(wheel, high), share, laps };
}

// How far the partner has turned when the wheel has turned by an angle.
export function follow(pair, angle) {
  const turns = Math.floor(angle / TURN);
  const at = Math.min(N - 1e-9, (angle - turns * TURN) / STEP);
  const i = Math.floor(at);
  return turns * pair.share + pair.turned[i] + (pair.turned[i + 1] - pair.turned[i]) * (at - i);
}

// The partner's radius at an angle of its own.
export function partnerRadius({ wheel, gap, turned, share }, angle) {
  const rest = angle - Math.floor(angle / share) * share;
  let low = 0;
  let high = N;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (turned[middle] <= rest) low = middle;
    else high = middle;
  }
  const part = (rest - turned[low]) / (turned[high] - turned[low]);
  return gap - wheel[low] * (1 - part) - wheel[wrap(high)] * part;
}

// Speed of the partner while the wheel turns once a second.
export const speedAt = ({ wheel, gap }, angle) => {
  const r = radiusAt(wheel, angle);
  return r / (gap - r);
};

// Where the wheel reaches deepest into its partner, as an angle ahead of the point of contact.
export function overlapAt(pair, angle) {
  const { wheel, gap } = pair;
  const facing = follow(pair, angle);
  const lead = Math.ceil(angle / STEP - 1e-6) * STEP - angle;
  let worst = { depth: 0, angle: 0 };
  for (let k = -N / 3; k <= N / 3; k += 2) {
    const ahead = k * STEP + lead;
    const r = radiusAt(wheel, angle + ahead);
    const [across, up] = [gap - r * Math.cos(ahead), r * Math.sin(ahead)];
    const depth = partnerRadius(pair, facing + Math.atan2(up, across)) - Math.hypot(across, up);
    if (depth > worst.depth) worst = { depth, angle: ahead };
  }
  return worst;
}

export function jams(pair) {
  for (let i = 0; i < N; i += 8) if (overlapAt(pair, i * STEP).depth > TOUCH) return true;
  return false;
}

// Whether the partner has the shape of the wheel itself. A wheel with one, two or more equal
// bumps then faces its partner half a bump round.
const HALVES = [1, 2, 3, 4, 5, 6, 8].map((bumps) => TURN / bumps / 2);
export function isTwin(pair) {
  if (pair.laps !== 1) return false;
  const slack = 0.01 * (Math.max(...pair.wheel) - Math.min(...pair.wheel)) + 1e-4;
  return HALVES.some((half) => pair.wheel.every((r, i) => Math.abs(r - partnerRadius(pair, i * STEP + half)) < slack));
}
