import { CRAFTS, DEG, bestVmg, boatSpeed, noGoEdge, polar } from './sail.js';
import { polarText, speedText, story } from './story.js';
import { drawPolar, drawScene } from './draw.js';

const $ = (id) => document.getElementById(id);

const sceneCanvas = $('scene');
const polarCanvas = $('polar');
const headingInput = $('heading');
const windInput = $('wind');

const polars = new Map();
let pending = false;

function colours() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return {
    ink: get('--ink'), muted: get('--muted'), rule: get('--rule'), accent: get('--accent'),
    wind: get('--wind'), go: get('--go'), panel: get('--panel'),
  };
}

// Draw at the screen's pixel density, in the canvas's own logical size.
function context(canvas) {
  if (!canvas.dataset.w) {
    canvas.dataset.w = canvas.width;
    canvas.dataset.h = canvas.height;
  }
  const w = Number(canvas.dataset.w);
  const h = Number(canvas.dataset.h);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function read() {
  const picked = document.querySelector('input[name="craft"]:checked');
  return {
    craft: CRAFTS[picked ? picked.value : 'dinghy'],
    heading: Number(headingInput.value),
    W: Number(windInput.value),
  };
}

// The polar and the edge of the no-go zone, worked out once per craft and wind.
function polarFor(craft, W) {
  const key = `${craft.name}:${W}`;
  if (!polars.has(key)) {
    const points = polar(W, craft, 2);
    polars.set(key, { points, noGo: noGoEdge(points, W, craft) });
  }
  return polars.get(key);
}

function render() {
  pending = false;
  const { craft, heading, W } = read();
  const { points, noGo } = polarFor(craft, W);
  const state = boatSpeed(heading * DEG, W, craft);
  const c = colours();

  $('heading-value').textContent = `${heading}°`;
  $('wind-value').textContent = speedText(W);
  $('story').textContent = story(craft, W, heading, state, noGo);
  $('polar-text').textContent = polarText(craft, W, points, noGo);

  const s = context(sceneCanvas);
  drawScene(s.ctx, s.w, s.h, { beta: heading * DEG, W, noGo, state }, c);
  const p = context(polarCanvas);
  const { up, down } = bestVmg(points);
  drawPolar(p.ctx, p.w, p.h, { points, W, heading: { deg: heading, speed: state.speed }, up, down }, c);
}

function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(render);
}

headingInput.addEventListener('input', schedule);
windInput.addEventListener('input', schedule);
$('crafts').addEventListener('change', schedule);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', schedule);
window.addEventListener('resize', schedule);

render();
