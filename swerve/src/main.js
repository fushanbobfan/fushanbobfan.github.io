import { pitch } from './flight.js';
import { lateShare } from './late.js';
import { clockText, lateText, speedText, story } from './story.js';
import { drawCatcher, drawGap, drawSide, drawTop } from './draw.js';

const $ = (id) => document.getElementById(id);
const HOLD = 1.5; // wall-clock seconds the finished pitch stays on screen before it is thrown again

const sliders = { mph: $('mph'), rpm: $('rpm'), clock: $('clock'), efficiency: $('efficiency') };
const slow = $('slow');
const pauseButton = $('pause');
const canvases = { catcher: $('catcher'), side: $('side'), top: $('top'), gap: $('gap') };

let settings = null;
let result = null;
let late = null;
let t = 0; // flight time shown, in seconds
let held = 0; // wall-clock seconds the finished pitch has been shown
let running = true;
let last = null;

function colours() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return {
    ink: get('--ink'), muted: get('--muted'), rule: get('--rule'), accent: get('--accent'),
    band: get('--band'), panel: get('--panel'),
  };
}

function read() {
  return {
    mph: Number(sliders.mph.value),
    rpm: Number(sliders.rpm.value),
    clock: Number(sliders.clock.value),
    efficiency: Number(sliders.efficiency.value) / 100,
  };
}

function describe() {
  $('mph-value').textContent = speedText(settings.mph);
  $('rpm-value').textContent = `${settings.rpm} rpm (${(settings.rpm / 60).toFixed(1)} turns a second)`;
  $('clock-value').textContent = clockText(settings.clock);
  $('efficiency-value').textContent = `${Math.round(settings.efficiency * 100)}%`;
  $('story').textContent = story(settings, result);
  $('late').textContent = lateText(result, late);
}

function draw() {
  const c = colours();
  const { catcher, side, top, gap } = canvases;
  drawCatcher(catcher.getContext('2d'), catcher.width, catcher.height, result, t, settings, c);
  drawSide(side.getContext('2d'), side.width, side.height, result, t, c);
  drawTop(top.getContext('2d'), top.width, top.height, result, t, c);
  drawGap(gap.getContext('2d'), gap.width, gap.height, late, t, c, result.reached);
}

// Recompute the pitch from the controls and throw it from the start.
function rethrow() {
  settings = read();
  result = pitch(settings);
  late = lateShare(result);
  t = 0;
  held = 0;
  last = null;
  describe();
  draw();
}

const flightEnd = () => Math.max(result.real.end.t, result.ghost.end.t);

function advance(seconds) {
  if (t < flightEnd()) {
    t = Math.min(flightEnd(), t + seconds / Number(slow.value));
  } else {
    held += seconds;
    if (held >= HOLD) {
      t = 0;
      held = 0;
    }
  }
}

function frame(now) {
  if (running) {
    if (last !== null) advance(Math.min(0.05, (now - last) / 1000));
    last = now;
    draw();
  }
  requestAnimationFrame(frame);
}

function setRunning(on) {
  running = on;
  last = null;
  pauseButton.textContent = on ? 'Pause' : 'Play';
}

// Paused, the canvases are not redrawn each frame, so redraw them when the
// colour scheme changes.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);

for (const slider of Object.values(sliders)) slider.addEventListener('input', rethrow);
for (const button of document.querySelectorAll('[data-mph]')) {
  button.addEventListener('click', () => {
    for (const key of Object.keys(sliders)) sliders[key].value = button.dataset[key];
    rethrow();
    setRunning(true);
  });
}
slow.addEventListener('change', () => { last = null; });
pauseButton.addEventListener('click', () => setRunning(!running));

rethrow();
requestAnimationFrame(frame);
