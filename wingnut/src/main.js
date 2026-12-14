import { BODIES, buildBody } from './body.js';
import { newSim, advance, energy, momentumWorld, smallWobble, motionPeriod, meanFlipGap, launchFrom } from './spin.js';
import { drawScene, drawPlot, drawSphere, sphereScale } from './draw.js';
import { polhode, polhodeLevels, unitMomentum, nearestAxis, pickSphere } from './sphere.js';
import {
  formatDegrees, formatRate, formatSeconds, momentsText, axisLabel, spinSentence,
  growthText, flipText, seenText, driftText, pathText, pickedText, lossText, lossSentence,
  drainingPathText, drainingFlipText,
} from './readout.js';

const $ = (id) => document.getElementById(id);
const scene = $('scene');
const plot = $('plot');
const sctx = scene.getContext('2d');
const pctx = plot.getContext('2d');
const sphereCanvas = $('sphere');
const qctx = sphereCanvas.getContext('2d');

const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;

export const PRESETS = {
  racket: { body: 'racket', axis: 1, wobble: 0, rate: 3, speed: '0.25', loss: 0 },
  handle: { body: 'racket', axis: 0, wobble: 0.7, rate: 3, speed: '0.25', loss: 0 },
  phone: { body: 'phone', axis: 1, wobble: 0.3, rate: 2, speed: '0.25', loss: 0 },
  wingnut: { body: 'wingnut', axis: 1, wobble: 0, rate: 3, speed: '0.25', loss: 0 },
  patient: { body: 'tbar', axis: 1, wobble: -2, rate: 2, speed: '0.5', loss: 0 },
  edge: { body: 'tbar', axis: 0, wobble: 1.6, rate: 2, speed: '0.25', loss: 0 },
  drain: { body: 'racket', axis: 0, wobble: 0.7, rate: 2, speed: '1', loss: 0.1 },
};

// The polhodes depend only on the body, so each body's are traced once.
const spheres = new Map();
const sphereFor = (body) => {
  if (!spheres.has(body.key)) {
    const I = body.moments;
    const { levels, separatrix } = polhodeLevels(I, 5);
    spheres.set(body.key, {
      loops: levels.flatMap((h) => polhode(I, h, 180).loops),
      separatrix: polhode(I, separatrix, 360).loops,
    });
  }
  return spheres.get(body.key);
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
  sphereCamera: { yaw: 3.9, elev: 0.45 },
  drag: null,
  sphereDrag: null,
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
    sphere: v('--panel', '#fbfaf6'),
    separatrix: '#b5522c',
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

// Launches a fresh spin from the controls, or with its angular momentum
// along body direction `from` when a point of the sphere was picked.
function toss(from = null) {
  state.picked = from;
  state.body = bodyFor($('body').value);
  const I = state.body.moments;
  const rate = rateRevs() * TAU;
  let axis = Number($('axis').value);
  let tilt = wobbleDeg();
  if (from) {
    const start = launchFrom(I, from, rate);
    const near = nearestAxis(start.w);
    axis = near.axis;
    tilt = near.angle / DEG;
    $('axis').value = String(axis);
    $('wobble').value = String(Math.max(-2, Math.min(1.8, Math.round(10 * Math.log10(Math.max(tilt, 0.01))) / 10)));
    state.sim = newSim(I, axis, rate, tilt * DEG, 8, start);
  } else {
    state.sim = newSim(I, axis, rate, tilt * DEG);
  }
  state.sim.gamma = Number($('loss').value);
  state.sim.lossy = state.sim.gamma > 0;
  state.start = { E: energy(I, state.sim.st.w), L: momentumWorld(I, state.sim.st) };
  state.drift = 0;
  state.small = smallWobble(I, axis, rate);
  state.period = motionPeriod(I, state.sim.st.w);
  labelAxes();
  $('wobble-value').textContent = formatDegrees(tilt);
  $('wobble').setAttribute('aria-valuetext', formatDegrees(tilt));
  $('legend-axis').dataset.axis = String(axis);
  $('rate-value').textContent = formatRate(rateRevs());
  $('loss-value').textContent = lossText(state.sim.gamma);
  state.tilt = tilt;
  describe();
  $('r-path').textContent = pathText(axis, state.period);
  if (from) $('status').textContent = pickedText(state.body, axis, tilt);
  else $('status').textContent = state.paused ? 'Paused.' : '';
  $('r-moments').textContent = momentsText(I);

  $('r-flip').textContent = flipText(axis, state.period);
  render();
}

function describe() {
  const { sim } = state;
  const lossy = !sim.lossy ? false : sim.gamma > 0 ? 'draining' : 'drained';
  $('spin-sentence').textContent = spinSentence(state.body, sim.axis, state.tilt, state.small, state.period, lossy);
  $('r-growth').textContent = growthText(sim.axis, state.small, state.period, lossy);
}

function render() {
  const { sim, body } = state;
  const I = body.moments;
  const c = colours();
  drawScene(sctx, scene.width, scene.height, body, sim, state.camera, c);
  drawPlot(pctx, plot.width, plot.height, sim, c);
  const path = (sim.lossy ? sim.path : sim.trace).map((s) => unitMomentum(I, s.w));
  drawSphere(qctx, sphereCanvas.width, sphereCanvas.height, sphereFor(body), path, state.sphereCamera, c);
  const E = energy(I, sim.st.w);
  const L = momentumWorld(I, sim.st);
  const L0 = state.start.L;
  const dL = Math.hypot(L[0] - L0[0], L[1] - L0[1], L[2] - L0[2]) / Math.hypot(...L0);
  if (sim.lossy) {
    // The motion changes as energy drains: describe it as it is now.
    const now = motionPeriod(I, sim.st.w);
    state.drift = Math.max(state.drift, dL);
    const share = E / state.start.E;
    $('r-seen').textContent = seenText(sim.flips.length, meanFlipGap(sim.flips), Infinity);
    $('r-flip').textContent = drainingFlipText(I, sim.axis, now, sim.st.w, sim.gamma > 0, sim.armed);
    $('r-path').textContent = drainingPathText(sim.axis, now);
    $('r-drift').textContent = `angular momentum held ${driftText(state.drift)}; energy ${Math.round(100 * share)}% of the start`;
    $('loss-sentence').textContent = lossSentence(body, share, sim.gamma > 0);
  } else {
    state.drift = Math.max(state.drift, Math.abs(E / state.start.E - 1), dL);
    const predicted = state.period.period / 2;
    $('r-seen').textContent = state.period.around === sim.axis && sim.flips.length === 0
      ? 'none, and none to come'
      : seenText(sim.flips.length, meanFlipGap(sim.flips), predicted);
    $('r-drift').textContent = `both held ${driftText(state.drift)}`;
    $('loss-sentence').textContent = '';
  }
  const speed = Number($('speed').value);
  $('r-time').textContent = `${formatSeconds(sim.st.t)}${speed === 1 ? '' : `, shown ${speedWords(speed)}`}`;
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

for (const id of ['body', 'axis']) $(id).addEventListener('change', () => toss());
$('wobble').addEventListener('input', () => toss());
// A new spin rate keeps a direction picked on the sphere.
$('rate').addEventListener('input', () => toss(state.picked));
$('speed').addEventListener('change', render);
// The drain can be turned up or down while the body spins.
$('loss').addEventListener('input', () => {
  state.sim.gamma = Number($('loss').value);
  if (state.sim.gamma > 0) state.sim.lossy = true;
  describe();
  $('loss-value').textContent = lossText(state.sim.gamma);
  render();
});
$('toss').addEventListener('click', () => toss(state.picked));
$('pause').addEventListener('click', () => setPaused(!state.paused));

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    $('body').value = p.body;
    $('axis').value = String(p.axis);
    $('wobble').value = String(p.wobble);
    $('rate').value = String(p.rate);
    $('speed').value = p.speed;
    $('loss').value = String(p.loss);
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
// On the sphere a drag turns the view and a click starts a spin from there.
sphereCanvas.addEventListener('pointerdown', (e) => {
  const { yaw, elev } = state.sphereCamera;
  state.sphereDrag = { x: e.clientX, y: e.clientY, yaw, elev, moved: false };
  sphereCanvas.setPointerCapture?.(e.pointerId);
});
sphereCanvas.addEventListener('pointermove', (e) => {
  const d = state.sphereDrag;
  if (!d) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
  if (!d.moved) return;
  const r = sphereCanvas.getBoundingClientRect();
  const k = sphereCanvas.width / (r.width || sphereCanvas.width);
  state.sphereCamera.yaw = d.yaw - ((e.clientX - d.x) * k) / 160;
  state.sphereCamera.elev = Math.max(-1.4, Math.min(1.4, d.elev + ((e.clientY - d.y) * k) / 160));
  render();
});
sphereCanvas.addEventListener('pointerup', (e) => {
  const d = state.sphereDrag;
  state.sphereDrag = null;
  if (!d || d.moved) return;
  // Canvas pixels from the pointer, inside the canvas' border.
  const r = sphereCanvas.getBoundingClientRect();
  const inner = sphereCanvas.clientWidth || r.width || sphereCanvas.width;
  const k = sphereCanvas.width / inner;
  const x = (e.clientX - r.left - (sphereCanvas.clientLeft || 0)) * k;
  const y = (e.clientY - r.top - (sphereCanvas.clientTop || 0)) * k;
  const { width, height } = sphereCanvas;
  const { yaw, elev } = state.sphereCamera;
  const u = pickSphere(x, y, width, height, sphereScale(width, height), yaw, elev);
  if (u) toss(u);
});
sphereCanvas.addEventListener('pointercancel', () => (state.sphereDrag = null));
sphereCanvas.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    // Toss from the point of the sphere facing the viewer.
    e.preventDefault();
    const { width, height } = sphereCanvas;
    const { yaw, elev } = state.sphereCamera;
    toss(pickSphere(width / 2, height / 2, width, height, sphereScale(width, height), yaw, elev));
    return;
  }
  const turn = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] }[e.key];
  if (!turn) return;
  e.preventDefault();
  state.sphereCamera.yaw += turn[0];
  state.sphereCamera.elev = Math.max(-1.4, Math.min(1.4, state.sphereCamera.elev + turn[1]));
  render();
});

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
