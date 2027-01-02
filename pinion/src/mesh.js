// Two wheels in mesh. The left one drives and turns counter-clockwise; the right one has a load that
// holds it back, so it always rests against the left one and turns as far as it is pushed.
//
// Left wheel at (0, 0), right wheel at (distance, 0), y up. Tooth i of the left wheel has its middle at
// `turned + i * step`. Seen from the right wheel, angles count upwards from the line to the left one;
// its tooth i has its middle at `pushed + (i + 1/2) * step` and lies above tooth i of the left wheel.

const SAMPLES = 12;
const GOLD = (Math.sqrt(5) - 1) / 2;

export function couple(left, right, apart = 0) {
  return { left, right, distance: left.pitch + right.pitch + apart };
}

// A point at distance r and angle a from the left centre, as distance and angle from the right one.
export function across(distance, r, a) {
  const x = distance - r * Math.cos(a);
  const y = r * Math.sin(a);
  return [Math.hypot(x, y), Math.atan2(y, x)];
}

// How far tooth i of the left wheel pushes the right wheel, and at which distance from the left centre
// they touch. Null if that tooth does not reach the right wheel. `side` -1 gives the backs of the teeth:
// how far the right wheel could turn on before its tooth i - 1 meets the back of tooth i.
export function push({ left, right, distance }, turned, i, side = 1) {
  const middle = turned + i * left.step;
  const seen = (r) => across(distance, r, middle + side * left.half(r));
  const reach = (r) => {
    const [far, up] = seen(r);
    return side * up + right.half(Math.min(far, right.tip)) - side * (i + side / 2) * right.step;
  };
  if (Math.abs(middle) > Math.PI / 2 || seen(left.tip)[0] >= right.tip) return null;
  // The side is within the right wheel's reach from some distance on.
  let low = Math.max(left.root, distance - right.tip);
  if (seen(low)[0] > right.tip) {
    let high = left.tip;
    for (let n = 0; n < 45; n += 1) {
      const mid = (low + high) / 2;
      if (seen(mid)[0] > right.tip) low = mid;
      else high = mid;
    }
    low = high;
  }
  const at = (n) => low + ((left.tip - low) * n) / SAMPLES;
  let best = 0;
  for (let n = 1; n <= SAMPLES; n += 1) if (reach(at(n)) > reach(at(best))) best = n;
  let [from, to] = [at(Math.max(0, best - 1)), at(Math.min(SAMPLES, best + 1))];
  for (let n = 0; n < 40; n += 1) {
    const [a, b] = [to - GOLD * (to - from), from + GOLD * (to - from)];
    if (reach(a) > reach(b)) to = b;
    else from = a;
  }
  const r = [(from + to) / 2, low, left.tip].reduce((a, b) => (reach(b) > reach(a) ? b : a));
  return { i, r, pushed: side * reach(r), angle: middle + side * left.half(r) };
}

function pairs(mesh, turned, side) {
  const near = Math.round(-turned / mesh.left.step);
  return [-2, -1, 0, 1, 2].map((n) => push(mesh, turned, near + n, side)).filter(Boolean);
}

// Where the right wheel rests, and the pairs of teeth that touch there, the one that carries it first.
export function rest(mesh, turned) {
  const all = pairs(mesh, turned, 1).sort((a, b) => b.pushed - a.pushed);
  const { pushed } = all[0];
  return { pushed, touching: all.filter((pair) => pushed - pair.pushed < 1e-7) };
}

// How far the right wheel can be turned on by hand before the backs of the teeth meet.
export function play(mesh, turned) {
  return Math.min(...pairs(mesh, turned, -1).map((pair) => pair.pushed)) - rest(mesh, turned).pushed;
}

// The speed of the right wheel, as a multiple of its average.
export function speed(mesh, turned, pair = rest(mesh, turned).touching[0]) {
  const d = 1e-5;
  const before = push(mesh, turned - d, pair.i);
  const after = push(mesh, turned + d, pair.i);
  if (!before || !after) return null;
  return ((after.pushed - before.pushed) / (2 * d)) * (mesh.right.teeth / mesh.left.teeth);
}

// One tooth's worth of turning, in equal steps.
export function cycle(mesh, steps = 240) {
  return Array.from({ length: steps }, (_, n) => {
    const turned = (mesh.left.step * n) / steps;
    const { pushed, touching } = rest(mesh, turned);
    return { turned, pushed, pair: touching[0], count: touching.length, speed: speed(mesh, turned, touching[0]) };
  });
}
