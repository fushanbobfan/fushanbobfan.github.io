import { ARM_FROUDES, armAngle } from './arms.js';

// Works out the chart of arm angle against speed off the page's main thread
// and sends each point as soon as it is ready.
self.onmessage = (event) => {
  const { cols } = event.data;
  for (const froude of ARM_FROUDES) self.postMessage({ froude, angle: armAngle(froude, cols) });
};
