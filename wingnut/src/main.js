import { BODIES, buildBody } from './body.js';
import { newSim, advance, energy, momentumWorld, smallWobble, motionPeriod, meanFlipGap } from './spin.js';
import { drawScene, drawPlot } from './draw.js';
import {
  formatDegrees, formatRate, formatSeconds, momentsText, axisLabel, spinSentence,
  growthText, flipText, seenText, driftText,
} from './readout.js';

const $ = (id) => document.getElementById(id);
const scene = $('scene');
const plot = $('plot');
const sctx = scene.getContext('2d');
const pctx = plot.getContext('2d');

const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;

export const PRESETS = {
  racket: { body: 'racket', axis: 1, wobble: 0, rate: 3, speed: '0.25' },
  handle: { body: 'racket', axis: 0, wobble: 0.7, rate: 3, speed: '0.25' },
  phone: { body: 'phone', axis: 1, wobble: 0.3, rate: 2, speed: '0.25' },
  wingnut: { body: 'wingnut', axis: 1, wobble: 0, rate: 3, speed: '0.25' },
  patient: { body: 'tbar', axis: 1, wobble: -2, rate: 2, speed: '0.5' },
  edge: { body: 'tbar', axis: 0, wobble: 1.6, rate: 2, speed: '0.25' },
};

const bodies = new Map();
const bodyFor = (key) => {
  if (!bodies.has(key)) bodies.set(key, buildBody(key));
  return bodies.get(key);
};

const reduceMotion = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

const state = {
  body: null,
  sim: null,
  paused: reduceMotion,
  camera: { yaw: -0.6, elev: 0.3 },
  drag: null,
  last: null,
  start: null,
  frame: 0,
};

function colours() {
  const css = globalThis.getComputedStyle?.(document.documentElement);
  const v = (name, fallback) => (css && css.getPropertyValue(name).trim()) || fallback;
  return {
    momentum: v('--muted', '#625b52'),
    omega: '#1e8449',
    rule: v('--rule', '#d4cfc3'),
    muted: v('--muted', '#625b52'),
    flip: v('--rule', '#d4cfc3'),
  };
}

const wobbleDeg = () => 10 ** Number($('wobble').value);
const rateRevs = () => Number($('rate').value);

function labelAxes() {
  const body = state.body;
  const select = $('axis');
  const options = select.options || [];
  for (let k = 0; k < 3; k++) {
    const opt = options[k];
    if (opt && typeof opt === 'object') opt.textContent = axisLabel(body, k);
    $(`legend-${k}`).textContent = `about the axis ${body.names[k]}`;
  }
}

// Launches a fresh spin from the controls.
function toss() {
  state.body = bodyFor($('body').value);
  const I = state.body.moments;
  const axis = Number($('axis').value);
  const rate = rateRevs() * TAU;
  state.sim = newSim(I, axis, rate, wobbleDeg() * DEG);
  state.start = { E: energy(I, state.sim.st.w), L: momentumWorld(I, state.sim.st) };
  state.drift = 0;
  state.small = smallWobble(I, axis, rate);
  state.period = motionPeriod(I, state.sim.st.w);
  labelAxes();
  $('wobble-value').textContent = formatDegrees(wobbleDeg());
  $('wobble').setAttribute('aria-valuetext', formatDegrees(wobbleDeg()));
  $('legend-axis').dataset.axis = String(axis);
  $('rate-value').textContent = formatRate(rateRevs());
  $('spin-sentence').textContent = spinSentence(state.body, axis, wobbleDeg(), state.small, state.period);
  $('r-moments').textContent = momentsText(I);
  $('r-growth').textContent = growthText(axis, state.small, state.period);
  $('r-flip').textContent = flipText(axis, state.period);
  render();
}

function render() {
  const { sim, body } = state;
  const I = body.moments;
  const c = colours();
  drawScene(sctx, scene.width, scene.height, body, sim, state.camera, c);
  drawPlot(pctx, plot.width, plot.height, sim, c);
  const E = energy(I, sim.st.w);
  const L = momentumWorld(I, sim.st);
  const L0 = state.start.L;
  const dL = Math.hypot(L[0] - L0[0], L[1] - L0[1], L[2] - L0[2]) / Math.hypot(...L0);
  state.drift = Math.max(state.drift, Math.abs(E / state.start.E - 1), dL);
  const predicted = state.period.period / 2;
  $('r-seen').textContent = state.period.around === sim.axis && sim.flips.length === 0
    ? 'none, and none to come'
    : seenText(sim.flips.length, meanFlipGap(sim.flips), predicted);
  const speed = Number($('speed').value);
  $('r-time').textContent = `${formatSeconds(sim.st.t)}${speed === 1 ? '' : `, shown ${speedWords(speed)}`}`;
  $('r-drift').textContent = driftText(state.drift);
}

function speedWords(speed) {
  return { 0.5: 'at half speed', 0.25: 'at quarter speed', 0.1: 'at a tenth of full speed' }[speed] || `at ×${speed}`;
}

function tick(now) {
  if (!state.paused) {
    const real = state.last === null || !(now > state.last) ? 1 / 60 : Math.min(0.05, (now - state.last) / 1000);
    advance(state.body.moments, state.sim, real * Number($('speed').value));
    render();
  }
  state.last = now;
  requestAnimationFrame(tick);
}

function setPaused(paused) {
  state.paused = paused;
  $('pause').textContent = paused ? 'Play' : 'Pause';
  $('pause').setAttribute('aria-pressed', String(paused));
  $('status').textContent = paused ? 'Paused.' : '';
}

for (const id of ['body', 'axis']) $(id).addEventListener('change', toss);
for (const id of ['wobble', 'rate']) $(id).addEventListener('input', toss);
$('speed').addEventListener('change', render);
$('toss').addEventListener('click', toss);
$('pause').addEventListener('click', () => setPaused(!state.paused));

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    $('body').value = p.body;
    $('axis').value = String(p.axis);
    $('wobble').value = String(p.wobble);
    $('rate').value = String(p.rate);
    $('speed').value = p.speed;
    toss();
    if (state.paused && !reduceMotion) setPaused(false);
  });
}

scene.addEventListener('pointerdown', (e) => {
  state.drag = { x: e.clientX, y: e.clientY, yaw: state.camera.yaw, elev: state.camera.elev };
  scene.setPointerCapture?.(e.pointerId);
});
scene.addEventListener('pointermove', (e) => {
  if (!state.drag) return;
  const r = scene.getBoundingClientRect();
  const k = scene.width / (r.width || scene.width);
  state.camera.yaw = state.drag.yaw - ((e.clientX - state.drag.x) * k) / 160;
  state.camera.elev = Math.max(-1.4, Math.min(1.4, state.drag.elev + ((e.clientY - state.drag.y) * k) / 160));
  render();
});
for (const type of ['pointerup', 'pointercancel']) scene.addEventListener(type, () => (state.drag = null));
scene.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    e.preventDefault();
    setPaused(!state.paused);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    state.camera.yaw += e.key === 'ArrowLeft' ? 0.15 : -0.15;
    render();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault();
    state.camera.elev = Math.max(-1.4, Math.min(1.4, state.camera.elev + (e.key === 'ArrowUp' ? 0.15 : -0.15)));
    render();
  }
});

toss();
setPaused(state.paused);
if (reduceMotion) $('status').textContent = 'Paused because your system asks for less motion. Press Play to start.';
requestAnimationFrame(tick);

export { BODIES };
