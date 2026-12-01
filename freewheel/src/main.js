import { BENCHMARK } from './bike.js';
import { startRide, step } from './ride.js';
import { story, speedText } from './story.js';
import { EIGEN_PAD, drawEigen, drawRear, drawTop, drawTraces, eigenCurves, linear } from './draw.js';

const $ = (id) => document.getElementById(id);
const DT = 0.005;
const KEEP = 12; // seconds of history kept for the traces and the track

const bike = BENCHMARK;
const speed = $('speed');
const push = $('push');
const locked = $('locked');
const pauseButton = $('pause');
const canvases = { rear: $('rear'), top: $('top'), traces: $('traces'), eigen: $('eigen') };
const curves = eigenCurves(bike, 10, 400);

let states = [startRide(0)];
let running = true;
let last = null;
let owed = 0; // wall-clock seconds not yet simulated, carried between frames

function colours() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return { ink: get('--ink'), muted: get('--muted'), rule: get('--rule'), accent: get('--accent'), band: get('--band') };
}

const v = () => Number(speed.value);
const leanRate = () => (Number(push.value) * Math.PI) / 180;

function describe() {
  $('speed-value').textContent = speedText(v());
  $('push-value').textContent = `sets it leaning at ${push.value}° per second`;
  $('story').textContent = story(bike, v(), locked.checked);
}

function draw() {
  const c = colours();
  const s = states.at(-1);
  drawRear(canvases.rear.getContext('2d'), canvases.rear.width, canvases.rear.height, s, c);
  drawTop(canvases.top.getContext('2d'), canvases.top.width, canvases.top.height, states, bike, c);
  drawTraces(canvases.traces.getContext('2d'), canvases.traces.width, canvases.traces.height, states, c);
  drawEigen(canvases.eigen.getContext('2d'), canvases.eigen.width, canvases.eigen.height, curves, bike, v(), c);
}

function advance(seconds) {
  let s = states.at(-1);
  owed += seconds;
  const n = Math.floor(owed / DT);
  owed -= n * DT;
  for (let i = 0; i < n && !s.fallen; i++) {
    s = step(bike, v(), s, DT, locked.checked);
    states.push(s);
  }
  const cutoff = s.t - KEEP;
  if (states[0].t < cutoff - 1) states = states.filter((p) => p.t >= cutoff);
}

function frame(now) {
  if (running) {
    if (last !== null) advance(Math.min(0.05, (now - last) / 1000));
    last = now;
    draw();
    if (states.at(-1).fallen) setRunning(false);
  }
  requestAnimationFrame(frame);
}

function setRunning(on) {
  running = on;
  last = null;
  owed = 0;
  pauseButton.textContent = on ? 'Pause' : 'Play';
  pauseButton.disabled = states.at(-1).fallen;
}

function pushBike() {
  states = [startRide(leanRate())];
  setRunning(true);
  draw();
}

// Paused or fallen, the canvases are not redrawn each frame, so redraw them
// when the colour scheme changes.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);

speed.addEventListener('input', () => { describe(); draw(); });
push.addEventListener('input', describe);
locked.addEventListener('change', () => { describe(); pushBike(); });
$('go').addEventListener('click', pushBike);
pauseButton.addEventListener('click', () => setRunning(!running));
for (const button of document.querySelectorAll('[data-speed]')) {
  button.addEventListener('click', () => {
    speed.value = button.dataset.speed;
    describe();
    pushBike();
  });
}

canvases.eigen.addEventListener('click', (event) => {
  const box = canvases.eigen.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width) * canvases.eigen.width;
  const toSpeed = linear(EIGEN_PAD.l, canvases.eigen.width - EIGEN_PAD.r, 0, 10);
  speed.value = String(Math.round(Math.min(10, Math.max(0, toSpeed(x))) * 10) / 10);
  describe();
  pushBike();
});

describe();
pushBike();
requestAnimationFrame(frame);
