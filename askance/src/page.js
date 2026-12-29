// What the two views on the page share.
import { eyeAt } from './optics.js';
import { COLOURS } from './draw.js';
import { looking, render } from './view.js';

export const $ = (id) => document.getElementById(id);
export const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
export const colours = () => COLOURS[darkness?.matches ? 'dark' : 'light'];
export const clamp = (value, least, most) => Math.min(most, Math.max(least, value));

export const wayText = (turn) => (turn ? `${Math.abs(turn)}° to the ${turn > 0 ? 'right' : 'left'}` : 'in front');

// Draws what `scene` describes on a canvas: a quick look at once, for while things move, and a
// careful one when they have rested for a moment.
export function onlooker(canvas, scene) {
  const ctx = canvas.getContext('2d');
  const small = document.createElement('canvas');
  small.width = canvas.width / 2;
  small.height = canvas.height / 2;
  const smallCtx = small.getContext('2d');
  let settling = 0;
  const look = (on, { width, height }, careful) => {
    const { viewer, frame, radius, sheet, samples } = scene();
    const image = on.createImageData(width, height);
    render(image, looking(eyeAt(viewer), frame, width, height), radius, sheet, colours(), careful ? samples : 1);
    on.putImageData(image, 0, 0);
  };
  return () => {
    look(smallCtx, small, false);
    ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
    clearTimeout(settling);
    settling = setTimeout(() => look(ctx, canvas, true), 160);
  };
}

// Dragging a view sideways walks round it, and up or down moves the eye.
export function walkable(canvas, viewer, [low, top], moved) {
  let walk = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button || walk) return;
    canvas.setPointerCapture(event.pointerId);
    walk = { id: event.pointerId, x: event.clientX, y: event.clientY, from: { ...viewer } };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== walk?.id) return;
    const { width } = canvas.getBoundingClientRect();
    viewer.turn = clamp(Math.round(walk.from.turn - ((event.clientX - walk.x) / width) * 90), -90, 90);
    viewer.high = clamp(Math.round(walk.from.high + ((event.clientY - walk.y) / width) * 60), low, top);
    moved();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === walk?.id) walk = null;
    });
  }
}
