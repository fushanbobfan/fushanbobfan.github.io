import { CRAFTS, polarWithEdge } from './sail.js';

// Works out a polar off the page's thread: { key, craft, W } in,
// { key, points, noGo } out.
self.onmessage = (event) => {
  const { key, craft, W } = event.data;
  self.postMessage({ key, ...polarWithEdge(W, CRAFTS[craft]) });
};
