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

// Follow one finger or the mouse, in the drawing's coordinates. `start` returns what to do as it
// moves, or nothing if it has taken hold of nothing. With `firm`, a finger that holds something does
// not scroll the page.
export function drag(canvas, { width, height }, start, { firm = false, end = () => {} } = {}) {
  let held = null;
  const at = (event) => {
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) * width) / box.width, ((event.clientY - box.top) * height) / box.height];
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (held || event.button) return;
    const move = start(at(event));
    if (!move) return;
    held = { id: event.pointerId, move };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (held?.id === event.pointerId) held.move(at(event));
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (held?.id !== event.pointerId) return;
      held = null;
      end();
    });
  }
  // The pointer goes down before the touch starts, so by now it is known whether it holds something.
  canvas.addEventListener('touchstart', (event) => {
    if (firm && held) event.preventDefault();
  }, { passive: false });
}

// Run a picture from a button. `step` gets the seconds played so far. A page in the background gets
// no frames, so that time does not count.
export function player(button, words, begin) {
  let frame = 0;
  const show = () => { button.textContent = words[frame ? 1 : 0]; };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    show();
  };
  button.addEventListener('click', () => {
    if (frame) {
      stop();
      return;
    }
    const step = begin();
    let last = null;
    let played = 0;
    const next = (time) => {
      played += last === null ? 0 : Math.min(0.05, (time - last) / 1000);
      last = time;
      frame = requestAnimationFrame(next);
      if (step(played) === false) stop();
    };
    frame = requestAnimationFrame(next);
    show();
  });
  show();
  return { stop };
}
