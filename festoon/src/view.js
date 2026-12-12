// A uniform scale from metres (y up) to canvas pixels (y down) that fits a
// box of the world into the canvas with a margin.

export function fitView(box, width, height, margin = 0.1) {
  const w = Math.max(box.right - box.left, 1e-6);
  const h = Math.max(box.top - box.bottom, 1e-6);
  const scale = Math.min((width * (1 - 2 * margin)) / w, (height * (1 - 2 * margin)) / h);
  const cx = (box.left + box.right) / 2;
  const cy = (box.bottom + box.top) / 2;
  const toPx = (x, y) => ({ x: width / 2 + (x - cx) * scale, y: height / 2 - (y - cy) * scale });
  const toWorld = (px, py) => ({ x: cx + (px - width / 2) / scale, y: cy - (py - height / 2) / scale });
  return { scale, toPx, toWorld, width, height };
}

// The box to show: both supports and the lowest the chain will reach,
// with at least `minSize` metres each way so a short chain is not blown up.
export function sceneBox(A, B, lowestY, minSize = 6) {
  let left = Math.min(A.x, B.x);
  let right = Math.max(A.x, B.x);
  let top = Math.max(A.y, B.y);
  let bottom = Math.min(lowestY, A.y, B.y);
  if (right - left < minSize) {
    const mid = (left + right) / 2;
    left = mid - minSize / 2;
    right = mid + minSize / 2;
  }
  if (top - bottom < minSize / 2) bottom = top - minSize / 2;
  // Room above the supports for their labels.
  top += (top - bottom) * 0.08;
  return { left, right, top, bottom };
}

// Pick a "nice" scale-bar length (1, 2 or 5 times a power of ten) close to
// `target` metres.
export function niceLength(target) {
  const p = Math.pow(10, Math.floor(Math.log10(target)));
  const m = target / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
