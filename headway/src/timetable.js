// The evenly spaced service the buses set out on: how long a lap takes when
// every bus finds the same number of people at every stop, and how fast a
// departure from it grows. Times are in seconds.

import { MEAN_RIDE } from './riders.js';

export const STOPS = 12;
export const DRIVE = 150;
export const DOORS = 8;
export const CAPACITY = 80;

// The most people a bus can take on at each stop, lap after lap, without
// being full: as many get off as get on.
export const MOST_PER_STOP = CAPACITY / MEAN_RIDE;

// Rides differ in length, so with a few more than this at each stop some buses
// fill up now and then, and that alone upsets a clockwork service.
const MOST_CLOCKWORK = Math.floor(MOST_PER_STOP) - 1;

// While a bus boards one person, this many more turn up at its stop.
export const feedback = ({ perMinute, board }) => (perMinute / 60) * board;

// lap = STOPS * (DRIVE + DOORS + riders * board), riders = rate * lap / buses.
// With clockwork passengers the number at each stop has to be whole, so the
// driving time is trimmed to make it so.
export function timetable({ buses, perMinute, board, clockwork = false }) {
  const rate = perMinute / 60;
  const share = (STOPS * feedback({ perMinute, board })) / buses;
  const lap = share < 1 ? (STOPS * (DRIVE + DOORS)) / (1 - share) : Infinity;
  const wanted = (rate * lap) / buses;
  if (wanted > MOST_PER_STOP) {
    const full = STOPS * (DRIVE + DOORS + MOST_PER_STOP * board);
    return { lap: full, gap: full / buses, riders: MOST_PER_STOP, drive: DRIVE, overloaded: true };
  }
  if (!clockwork) return { lap, gap: lap / buses, riders: wanted, drive: DRIVE, overloaded: false };
  const riders = Math.max(1, Math.min(MOST_CLOCKWORK, Math.round(wanted)));
  const gap = riders / rate;
  const drive = (gap * buses) / STOPS - DOORS - riders * board;
  return { lap: gap * buses, gap, riders, drive, overloaded: false };
}

// A bus d seconds late finds d seconds' more people waiting, and more come
// while they board, so it leaves d / (1 - k) late, where k is the feedback.
export const growthPerStop = (settings) => 1 / (1 - feedback(settings));

export const stopsToDouble = (settings) => Math.LN2 / Math.log(growthPerStop(settings));
