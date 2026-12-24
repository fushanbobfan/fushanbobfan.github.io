// The people who turn up at one stop, as an endless list in order of arrival.
// Each stop has its own seeded stream, so the same seed brings the same people
// whatever the buses do.

export const LONGEST_RIDE = 6;
export const MEAN_RIDE = (1 + LONGEST_RIDE) / 2;

// mulberry32
export function randomStream(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// rate: people a second. from: when the last bus left, so the first person
// comes after that. Clockwork people come at equal steps, the first one half a
// step after the bus has gone.
export function riderStream({ rate, from, seed, clockwork = false }) {
  const random = randomStream(seed);
  let t = from;
  let count = 0;
  return () => {
    if (clockwork) {
      const rider = { at: from + (count + 0.5) / rate, ride: 1 + (count % LONGEST_RIDE) };
      count++;
      return rider;
    }
    t += -Math.log(1 - random()) / rate;
    return { at: t, ride: 1 + Math.floor(random() * LONGEST_RIDE) };
  };
}
