// The forces on a spinning ball in flight: gravity, drag along the motion and
// the Magnus force across it. Units are SI throughout.
//
// Axes: x runs from the pitcher towards home plate, z points up, and
// y = z × x points to the catcher's right (the pitcher's left).

export const AIR_DENSITY = 1.2; // kg/m³, sea level at about 20 °C
export const GRAVITY = 9.81; // m/s²

export const BASEBALL = {
  name: 'baseball',
  mass: 0.145, // kg
  radius: 0.0366, // m
  drag: () => 0.35,
};

export const RPM = (2 * Math.PI) / 60; // rad/s per rev/min

// Lift coefficient against the spin parameter S = rω⊥/v, the speed of the
// ball's surface relative to its flight: the fit of Sawicki, Hubbard and
// Stronge (2003), built on Alaways' measurements of pitched baseballs.
export function liftCoefficient(S) {
  return S <= 0.1 ? 1.5 * S : 0.09 + 0.6 * S;
}

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a) => Math.hypot(a[0], a[1], a[2]);

// The spin vector (rad/s) for a ball leaving along `dir` at `rpm`, where the
// part of the spin that pushes the ball sideways points the push towards
// `clock` as the catcher sees it: 12 is straight up (backspin), 3 is to the
// catcher's right, 6 straight down (topspin). `efficiency` is the share of
// the spin that pushes; the rest is gyro spin about the flight path, which
// turns the ball like a rifle bullet and pushes it nowhere.
export function spinVector(dir, rpm, clock, efficiency) {
  const u = scale(dir, 1 / norm(dir));
  // Up and right as the catcher sees them, square to the flight path.
  const z = [0, 0, 1];
  const up0 = add(z, scale(u, -dot(z, u)));
  const up = scale(up0, 1 / norm(up0));
  const right = cross(up, u);
  const angle = (clock * Math.PI) / 6;
  const push = add(scale(right, Math.sin(angle)), scale(up, Math.cos(angle)));
  const e = Math.min(1, Math.max(0, efficiency));
  const omega = rpm * RPM;
  // (u × push) × u = push, so spin along u × push pushes the ball towards push.
  return add(scale(cross(u, push), omega * e), scale(u, omega * Math.sqrt(1 - e * e)));
}

// Acceleration of the ball at velocity v (m/s) with spin omega (rad/s).
export function acceleration(ball, v, omega) {
  const speed = norm(v);
  const k = (0.5 * AIR_DENSITY * Math.PI * ball.radius ** 2) / ball.mass;
  let a = [0, 0, -GRAVITY];
  if (speed === 0) return a;
  a = add(a, scale(v, -k * ball.drag(speed) * speed));
  // ω × v is square to both; its length is ω⊥·v, so gyro spin drops out.
  const wxv = cross(omega, v);
  const side = norm(wxv);
  if (side > 0) {
    const S = (ball.radius * side) / (speed * speed);
    a = add(a, scale(wxv, (k * liftCoefficient(S) * speed * speed) / side));
  }
  return a;
}
