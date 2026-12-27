// A wheel is the distance from its axle to its rim, sampled at equal angles all the way round.
export const N = 1440;
export const TURN = 2 * Math.PI;
export const STEP = TURN / N;

export const wrap = (i) => ((i % N) + N) % N;

export function radiusAt(wheel, angle) {
  const at = angle / STEP;
  const i = Math.floor(at);
  const part = at - i;
  return wheel[wrap(i)] * (1 - part) + wheel[wrap(i + 1)] * part;
}

// Length along the rim from sample 0 to each sample; the last entry closes the turn.
export function rimLengths(wheel) {
  const along = new Float64Array(N + 1);
  for (let i = 0; i < N; i += 1) {
    const a = wheel[i];
    const b = wheel[wrap(i + 1)];
    along[i + 1] = along[i] + Math.sqrt((a - b) ** 2 + 4 * a * b * Math.sin(STEP / 2) ** 2);
  }
  return along;
}

// Scale a wheel until its rim is as long as that of a round wheel of radius 1.
export function trim(wheel) {
  const scale = TURN / rimLengths(wheel)[N];
  return wheel.map((r) => r * scale);
}

export const sample = (radius) => Float64Array.from({ length: N }, (_, i) => radius(i * STEP));

const polygon = (sides) => (angle) => {
  const side = TURN / sides;
  return 1 / Math.cos(angle - side * Math.round(angle / side));
};

const OFF = 0.4;
export const ECCENTRICITY = 0.5;

// Angle 0 is the middle of a side, or the end of the wheel nearest to an axle that is off centre.
export const WHEELS = {
  round: { name: 'Round', radius: () => 1 },
  triangle: { name: 'Triangle', sides: 3, radius: polygon(3) },
  square: { name: 'Square', sides: 4, radius: polygon(4) },
  pentagon: { name: 'Pentagon', sides: 5, radius: polygon(5) },
  hexagon: { name: 'Hexagon', sides: 6, radius: polygon(6) },
  oval: { name: 'Ellipse, axle in the middle', radius: (a) => 1 / Math.hypot(Math.cos(a) / 0.65, Math.sin(a)) },
  focus: { name: 'Ellipse, axle at a focus', radius: (a) => 1 / (1 + ECCENTRICITY * Math.cos(a)) },
  offset: { name: 'Round, axle off centre', radius: (a) => Math.sqrt(1 - (OFF * Math.sin(a)) ** 2) - OFF * Math.cos(a) },
  clover: { name: 'Clover', radius: (a) => 1 - 0.3 * Math.cos(3 * a) },
};

export const wheelOf = (key) => trim(sample(WHEELS[key].radius));
