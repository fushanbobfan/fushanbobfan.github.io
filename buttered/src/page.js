// What the pictures on the page share.
import { COLOURS } from './draw.js';

export const $ = (id) => document.getElementById(id);
const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');

export const colours = () => COLOURS[darkness?.matches ? 'dark' : 'light'];

export function whenLooksChange(draw) {
  darkness?.addEventListener('change', draw);
}

// Draw at the screen's own resolution while keeping the drawing's coordinates.
export function surface(canvas, { width, height }) {
  const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
}

// Call `step` with the seconds that have passed until it returns false. A page in the background gets
// no frames, so that time does not count.
export function film(step) {
  let last = null;
  let played = 0;
  let frame = 0;
  const next = (time) => {
    played += last === null ? 0 : Math.min(0.05, (time - last) / 1000);
    last = time;
    frame = requestAnimationFrame(next);
    if (step(played) === false) cancelAnimationFrame(frame);
  };
  frame = requestAnimationFrame(next);
  return () => cancelAnimationFrame(frame);
}

// Follow one finger or the mouse, in the drawing's coordinates. `start` returns what to do as it moves.
export function drag(canvas, { width, height }, start) {
  let held = null;
  const at = (event) => {
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) * width) / box.width, ((event.clientY - box.top) * height) / box.height];
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (held || event.button) return;
    held = { id: event.pointerId, move: start(at(event)) };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (held?.id === event.pointerId) held.move(at(event));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (held?.id === event.pointerId) held = null;
    });
  }
}
