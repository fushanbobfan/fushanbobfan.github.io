// What both pictures on the page share.
import { advance, release, settled } from './fall.js';
import { COLOURS, SCENE } from './draw.js';

export const $ = (id) => document.getElementById(id);
const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

export const colours = () => COLOURS[darkness?.matches ? 'dark' : 'light'];

// On a phone the picture shrinks, and its lettering must not.
export const print = (canvas) => Math.min(2.2, Math.max(1, (SCENE.width * 0.7) / canvas.getBoundingClientRect().width));

// Draw at the screen's own resolution while keeping the drawing's coordinates.
export function surface(canvas) {
  const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
  canvas.width = SCENE.width * ratio;
  canvas.height = SCENE.height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
}

// Where the pointer is, in the drawing's coordinates.
export function at(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return [((event.clientX - box.left) * SCENE.width) / box.width, ((event.clientY - box.top) * SCENE.height) / box.height];
}

export function whenLooksChange(draw) {
  darkness?.addEventListener('change', draw);
  addEventListener('resize', draw);
}

// Long enough for the tallest stack to come to rest.
const PATIENCE = 20;

// Let bricks fall, drawing as they go. Returns the falling world and a way to stop.
export function collapse(bricks, draw) {
  const world = release(bricks);
  let frame = 0;
  let waiting = 0;
  let last = null;
  const next = (time) => {
    // A page in the background gets no frames, so never catch up on more than a moment.
    advance(world, last === null ? 0 : Math.min(0.05, (time - last) / 1000));
    last = time;
    draw();
    if (!settled(world)) frame = requestAnimationFrame(next);
  };
  if (stillness?.matches) {
    // This takes a moment, so wait until the slider rests.
    waiting = setTimeout(() => {
      for (let t = 0; t < PATIENCE && !settled(world); t += 0.05) advance(world, 0.05);
      draw();
    }, 150);
  } else {
    frame = requestAnimationFrame(next);
  }
  return {
    bodies: world.bodies,
    stop() {
      cancelAnimationFrame(frame);
      clearTimeout(waiting);
    },
  };
}
