import { makeCradle, lift, advance, energy, ballEnergies } from './physics.js';
import { makeHistory, resetHistory, record } from './history.js';
import {
  layout, ballAt, angleUnder, drawCradle, drawForces, drawSplit, drawHistory,
} from './draw.js';
import { summarize, story, whyTable, speed, percent, plural, MODE_NOTE } from './readout.js';

const DEG = Math.PI / 180;
const $ = (id) => document.getElementById(id);
const controls = {
  count: $('count'), mode: $('mode'), striker: $('striker'), bounce: $('bounce'), gap: $('gap'), angle: $('angle'), speed: $('speed'),
};
const outputs = { bounce: $('bounce-value'), gap: $('gap-value'), angle: $('angle-value') };
const canvases = { cradle: $('cradle'), split: $('split'), forces: $('forces'), history: $('history') };
const ctx = {
  cradle: canvases.cradle.getContext('2d'),
  split: canvases.split.getContext('2d'),
  forces: canvases.forces.getContext('2d'),
  history: canvases.history.getContext('2d'),
};
const pauseButton = $('pause');

export const PRESETS = {
  one: { lifts: [{ side: 'left', count: 1 }], mode: 'hertz', gap: 0, bounce: 1 },
  heavy: { lifts: [{ side: 'left', count: 1 }], mode: 'hertz', gap: 0, bounce: 1, striker: 'carbide' },
  light: { lifts: [{ side: 'left', count: 1 }], mode: 'hertz', gap: 0, bounce: 1, striker: 'aluminium' },
  two: { lifts: [{ side: 'left', count: 2 }], mode: 'hertz', gap: 0, bounce: 1 },
  three: { lifts: [{ side: 'left', count: 3 }], mode: 'hertz', gap: 0, bounce: 1 },
  sides: { lifts: [{ side: 'left', count: 1 }, { side: 'right', count: 1 }], mode: 'hertz', gap: 0, bounce: 1 },
  spaced: { lifts: [{ side: 'left', count: 1 }], mode: 'hertz', gap: 1, bounce: 1 },
  textbook: { lifts: [{ side: 'left', count: 2 }], mode: 'ideal', gap: 0, bounce: 1 },
  soft: { lifts: [{ side: 'left', count: 1 }], mode: 'hertz', gap: 0, bounce: 0.9 },
};

function colours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    paper: v('--paper'), panel: v('--panel'), ink: v('--ink'), muted: v('--muted'), rule: v('--rule'),
    accent: v('--accent'), frame: v('--frame'), base: v('--base'), string: v('--string'), steel: v('--steel'),
    shine: v('--shine'), carbide: v('--carbide'), aluminium: v('--aluminium'),
  };
}
let palette = colours();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  palette = colours();
  drawAll();
});

let cradle = null;
let history = null;
let view = null;
let lifts = PRESETS.one.lifts;
let startEnergy = 0;
let summary = null;
let running = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let held = -1;
let frameId = 0;
let lastTime = null;

function options() {
  return {
    count: Number(controls.count.value),
    mode: controls.mode.value,
    restitution: Number(controls.bounce.value),
    gap: Number(controls.gap.value) / 1000,
    materials: [controls.striker.value],
  };
}

function liftAngle() {
  return Number(controls.angle.value) * DEG;
}

// A fresh cradle with the current settings, lifted as `lifts` says.
function rebuild() {
  cradle = makeCradle(options());
  history = makeHistory(cradle.n);
  view = layout(cradle, canvases.cradle.width, canvases.cradle.height);
  applyLifts();
}

function applyLifts() {
  const angle = liftAngle();
  const n = cradle.n;
  // Never lift more balls than leave one hanging between the two sides.
  const left = lifts.find((l) => l.side === 'left');
  const right = lifts.find((l) => l.side === 'right');
  const room = n - 1;
  const fit = [];
  if (left) fit.push({ side: 'left', count: Math.min(left.count, right ? Math.floor(room / 2) : room), angle });
  if (right) fit.push({ side: 'right', count: Math.min(right.count, left ? Math.floor(room / 2) : room), angle });
  lift(cradle, fit);
  lifts = fit.map(({ side, count }) => ({ side, count }));
  startEnergy = energy(cradle);
  resetHistory(history, startEnergy);
  record(history, 0, ballEnergies(cradle));
  summary = null;
  lastTime = null;
  updateFigures();
  updateWhy();
  $('story').textContent = held >= 0 ? '' : liftSentence();
  drawAll();
}

function liftSentence() {
  const parts = lifts.map((l) => `${plural(l.count, 'ball')} on the ${l.side}`);
  return `${parts.join(' and ')} lifted to ${controls.angle.value}°. `
    + (running ? 'Watch what comes out the other side.' : 'Press Resume to let go.');
}

function liftedCount() {
  return Math.max(...lifts.map((l) => l.count));
}

function updateWhy() {
  const k = liftedCount();
  $('why-k').textContent = String(k);
  $('why-k2').textContent = plural(k, 'ball');
  const rows = whyTable(cradle.n, k);
  $('why-rows').innerHTML = rows.map((r) => `<tr class="${r.works ? 'works' : 'fails'}"><td>${r.out}</td>`
    + `<td>${r.speed.toFixed(2)} v</td><td>${r.energy.toFixed(2)}</td><td>${r.verdict}</td></tr>`).join('');
  $('why-note').textContent = controls.striker.value === 'steel' ? ''
    : 'The table is for equal balls. A heavier or lighter first ball cannot hand its speed on whole, so the rule breaks.';
}

function updateOutputs() {
  outputs.bounce.textContent = Number(controls.bounce.value) === 1 ? '1 (perfectly elastic)' : Number(controls.bounce.value).toFixed(2);
  outputs.gap.textContent = Number(controls.gap.value) === 0 ? 'touching' : `${Number(controls.gap.value).toFixed(1)} mm`;
  outputs.angle.textContent = `${controls.angle.value}°`;
  $('mode-note').textContent = MODE_NOTE[controls.mode.value];
  controls.bounce.setAttribute('aria-valuetext', outputs.bounce.textContent);
  controls.gap.setAttribute('aria-valuetext', outputs.gap.textContent);
}

function updateFigures() {
  $('r-speed').textContent = summary ? speed(summary.speed) : '–';
  $('r-energy').textContent = startEnergy > 0 ? percent(energy(cradle) / startEnergy) : '–';
  $('r-impacts').textContent = String(cradle.impacts);
  $('r-time').textContent = `${cradle.time.toFixed(1)} s`;
}

function drawAll() {
  drawCradle(ctx.cradle, cradle, view, palette, held);
  drawSplit(ctx.split, summary, palette);
  drawForces(ctx.forces, cradle.firstEpisode, cradle.mode, palette);
  drawHistory(ctx.history, history, palette);
}

function frame(now) {
  frameId = 0;
  if (!running || held >= 0) return;
  if (lastTime !== null) {
    // Skip long gaps such as a hidden tab rather than catch up on them.
    const dt = Math.min(now - lastTime, 50) / 1000;
    advance(cradle, dt * Number(controls.speed.value));
    record(history, cradle.time, ballEnergies(cradle));
  }
  lastTime = now;
  // The first impact after letting go is the clean experiment; later ones meet
  // balls still jiggling from the last.
  if (!summary && cradle.firstEpisode) {
    summary = summarize(cradle.firstEpisode, cradle.masses);
    $('story').textContent = story(summary, cradle.mode, cradle.gap);
  }
  updateFigures();
  drawAll();
  schedule();
}

function schedule() {
  if (!frameId && running && held < 0) frameId = requestAnimationFrame(frame);
}

function setRunning(on) {
  running = on;
  pauseButton.textContent = on ? 'Pause' : 'Resume';
  lastTime = null;
  if (on) schedule();
  else if (frameId) {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }
}

for (const key of ['count', 'mode', 'striker', 'bounce', 'gap']) {
  controls[key].addEventListener(['count', 'mode', 'striker'].includes(key) ? 'change' : 'input', () => {
    updateOutputs();
    rebuild();
    schedule();
  });
}
controls.angle.addEventListener('input', () => {
  updateOutputs();
  applyLifts();
  schedule();
});
controls.speed.addEventListener('change', () => {
  lastTime = null;
});
$('release').addEventListener('click', () => {
  applyLifts();
  setRunning(true);
});
pauseButton.addEventListener('click', () => setRunning(!running));

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    controls.mode.value = p.mode;
    controls.gap.value = String(p.gap);
    controls.bounce.value = String(p.bounce);
    controls.striker.value = p.striker || 'steel';
    lifts = p.lifts;
    updateOutputs();
    rebuild();
    setRunning(true);
  });
}

// Dragging a ball lifts it and every ball beyond it on the side it is pulled to.
function pointer(event) {
  const rect = canvases.cradle.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) * canvases.cradle.width) / rect.width,
    y: ((event.clientY - rect.top) * canvases.cradle.height) / rect.height,
  };
}

canvases.cradle.addEventListener('pointerdown', (event) => {
  const { x, y } = pointer(event);
  const i = ballAt(cradle, view, x, y);
  if (i < 0) return;
  held = i;
  canvases.cradle.classList?.add('held');
  canvases.cradle.setPointerCapture?.(event.pointerId);
  if (frameId) {
    cancelAnimationFrame(frameId);
    frameId = 0;
  }
  drag(x);
});

function drag(x) {
  const angle = angleUnder(cradle, view, held, x);
  const side = angle < 0 ? 'left' : 'right';
  const count = side === 'left' ? held + 1 : cradle.n - held;
  // Pulling an end ball into the row would lift the whole row; ignore it.
  if (count >= cradle.n) return;
  lifts = [{ side, count }];
  controls.angle.value = String(Math.max(5, Math.min(60, Math.round(Math.abs(angle) / DEG))));
  updateOutputs();
  applyLifts();
}

canvases.cradle.addEventListener('pointermove', (event) => {
  if (held < 0) return;
  drag(pointer(event).x);
});

function letGo() {
  if (held < 0) return;
  held = -1;
  canvases.cradle.classList?.remove('held');
  setRunning(true);
  $('story').textContent = liftSentence();
  drawAll();
}
canvases.cradle.addEventListener('pointerup', letGo);
canvases.cradle.addEventListener('pointercancel', letGo);

updateOutputs();
rebuild();
setRunning(running);
