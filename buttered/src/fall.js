// A thin slice of toast tips over the edge of a table, slides off and falls.
//
// Lengths in metres, seconds, radians. The edge of the table is the origin, x points away from the
// table and y down. `out` is how far the middle of the slice has got past the edge, measured along
// the slice, and `turn` is how far it has tipped. The butter starts on top.

export const G = 9.81;
const STEP = 1 / 20000;
const SLOW = 1e-9;

// Everything at one moment on the edge. `push` is what the edge pushes with and `grip` the friction it
// takes to hold the slice in place, both per kilogram.
function onEdge({ out, speed, turn, spin }, half) {
  const swing = (half * half) / 3;
  const push = (swing * (G * Math.cos(turn) - 2 * speed * spin)) / (out * out + swing);
  return { push, grip: G * Math.sin(turn) + out * spin * spin, twist: (push * out) / swing };
}

// How the state changes, with the slice held by friction or sliding.
function rates(state, half, rub, held) {
  const { push, grip, twist } = onEdge(state, half);
  return { out: held ? 0 : state.speed, speed: held ? 0 : grip - rub * push, turn: state.spin, spin: twist };
}

const moved = (s, r, dt) => ({
  out: s.out + r.out * dt, speed: s.speed + r.speed * dt, turn: s.turn + r.turn * dt, spin: s.spin + r.spin * dt,
});

// One step of the midpoint rule.
const advance = (s, half, rub, held, dt) => moved(s, rates(moved(s, rates(s, half, rub, held), dt / 2), half, rub, held), dt);

// Where the middle is and how fast it goes.
const middle = ({ out, speed, turn, spin }) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return { x: out * c, y: out * s, vx: speed * c - out * spin * s, vy: speed * s + out * spin * c };
};

// The time on the edge, from the moment the slice is let go until the edge no longer touches it.
// `size` is the length of the slice, `out` its overhang past its middle, `speed` how fast it moves off.
// `slipped` is the turn at which it began to slide, or null if the push had it sliding from the start.
export function tip({ size, out, speed = 0, rub }) {
  const half = size / 2;
  let state = { out, speed, turn: 0, spin: 0 };
  let held = speed <= SLOW;
  let slipped = null;
  let time = 0;
  const path = [{ time, turn: 0, ...middle(state) }];
  for (let i = 1; ; i += 1) {
    const { push, grip } = onEdge(state, half);
    if (push <= 0 || state.out >= half) break;
    if (held && grip > rub * push) {
      held = false;
      if (speed <= SLOW) slipped = state.turn;
    }
    state = advance(state, half, rub, held, STEP);
    time = i * STEP;
    // Friction has stopped a slice that was pushed.
    if (!held && state.speed < 0) {
      state.speed = 0;
      held = true;
    }
    if (i % 40 === 0) path.push({ time, turn: state.turn, ...middle(state) });
  }
  const end = { time, turn: state.turn, spin: state.spin, ...middle(state) };
  path.push(end);
  return { path, end, half, slipped };
}

// The slice in the air, `later` seconds after it left the edge.
export function flying({ end }, later) {
  return {
    time: end.time + later,
    turn: end.turn + end.spin * later,
    x: end.x + end.vx * later,
    y: end.y + end.vy * later + (G * later * later) / 2,
  };
}

// The slice at any time before it lands.
export function spotAt(tipped, time) {
  const { path, end } = tipped;
  if (time >= end.time) return flying(tipped, time - end.time);
  const i = Math.max(1, path.findIndex((p) => p.time > time));
  const [a, b] = [path[i - 1], path[i]];
  const part = Math.max(0, (time - a.time) / (b.time - a.time));
  return { time, turn: a.turn + (b.turn - a.turn) * part, x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

const lowest = (spot, half) => spot.y + half * Math.abs(Math.sin(spot.turn));

// The moment the first edge of the slice meets the floor, `height` below the table. Above a very low
// floor the slice still leans on the table then.
export function landing(tipped, height) {
  const { end, half } = tipped;
  const met = (time) => lowest(spotAt(tipped, time), half) >= height;
  let after = 0;
  let before = 0;
  while (!met(after)) {
    before = after;
    after += 1 / 1000;
  }
  for (let i = 0; i < 30; i += 1) {
    const mid = (before + after) / 2;
    if (met(mid)) after = mid;
    else before = mid;
  }
  return { ...spotAt(tipped, after), leaning: after < end.time };
}

// The side it comes down on: past a quarter turn and short of three quarters, the butter is below.
export const butterDown = (turn) => Math.cos(turn) < 0;
