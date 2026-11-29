// One drop of the spring from the moment it is let go. Simulated time advances
// exactly, whatever the frame rate, and the run ends when the bottom of the
// spring reaches the floor.

import { hanging, step, stepSize, centreOfMass, G } from './spring.js';

export function createRun(spring, floor) {
  const run = {
    state: hanging(spring),
    h: stepSize(spring),
    pending: 0,
    landed: false,
    floor,
  };
  // A ball let go at the same moment from the height of the hand.
  run.ball = () => (G * run.state.t * run.state.t) / 2;
  run.centre = () => centreOfMass(run.state, spring);

  // Advance by `seconds` of simulated time; leftover time shorter than one
  // step carries over to the next call. `onSample` sees about `samples` states.
  run.advance = (seconds, onSample, samples = 8, maxSteps = 40000) => {
    if (run.landed) return;
    run.pending += seconds;
    const n = Math.min(Math.floor(run.pending / run.h), maxSteps);
    run.pending -= n * run.h;
    if (n === maxSteps) run.pending = 0;
    const every = Math.max(1, Math.floor(n / samples));
    for (let i = 1; i <= n; i++) {
      run.state = step(run.state, run.h, spring);
      if (run.state.x[spring.n - 1] >= floor) {
        run.landed = true;
        if (onSample) onSample(run.state);
        return;
      }
      if (onSample && i % every === 0) onSample(run.state);
    }
  };
  return run;
}
