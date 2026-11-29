import { makeSpring, continuum, centreOfMass, lumpSize, G } from './spring.js';
import { createRun } from './run.js';
import { seconds, grams, metres, stiffness, speed, story, compare } from './readout.js';
import { drawStage, drawChart } from './draw.js';

const $ = (id) => document.getElementById(id);
const controls = { mass: $('mass'), stiffness: $('stiffness'), closed: $('closed') };
const stage = $('stage');
const chartCanvas = $('chart');
// The floor lies this far below where the bottom of the spring hangs.
const DROP_ROOM = 0.5;

let spring = null;
let exact = null;
let run = null;
let floor = 1;
let samples = [];
let held = true;
let paused = false;
let last = null;

function colours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    ink: v('--ink'), muted: v('--muted'), rule: v('--rule'), accent: v('--accent'), trail: v('--trail'),
    coil: v('--coil'), coilBack: v('--coil-back'), hand: v('--hand'), handEdge: v('--hand-edge'),
    ball: v('--ball'), weight: v('--weight'),
  };
}
let palette = colours();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  palette = colours();
  draw();
});

function sample(state) {
  samples.push({
    t: state.t,
    top: state.x[0],
    bottom: state.x[spring.n - 1],
    centre: centreOfMass(state, spring),
    ball: (G * state.t * state.t) / 2,
  });
}

// Time for the continuum spring's bottom to reach the floor.
function landingTime() {
  const v = G * exact.collapse;
  const s = (-v + Math.sqrt(v * v + 2 * G * DROP_ROOM)) / G;
  return exact.collapse + s;
}

function setUp() {
  spring = makeSpring({
    mass: Number(controls.mass.value) / 1000,
    stiffness: Number(controls.stiffness.value),
    closedLength: Number(controls.closed.value) / 100,
  });
  exact = continuum(spring);
  floor = exact.length + DROP_ROOM;
  run = createRun(spring, floor);
  samples = [];
  sample(run.state);
  held = true;
  last = null;
  $('mass-value').textContent = grams(spring.mass);
  $('stiffness-value').textContent = stiffness(spring.stiffness);
  $('closed-value').textContent = metres(spring.closedLength);
  $('r-length').textContent = metres(exact.length);
  $('r-collapse').textContent = `${seconds(exact.collapse)}, √(M / 3k)`;
  $('r-compare').textContent = compare(exact);
  $('r-kick').textContent = `${speed(exact.kick)}, g √(M / k), at once in the smooth rope; `
    + 'the top coil of the chain needs a few hundredths of a second to reach it';
  $('r-sim').textContent = 'once the lump reaches the bottom';
  $('drop').disabled = false;
  $('run').disabled = true;
  $('run').textContent = 'Pause';
  paused = false;
  draw();
}

function phase() {
  if (held) return 'hanging';
  if (run.landed) return 'landed';
  return run.state.closedAt === null ? 'falling' : 'together';
}

function draw() {
  const state = run.state;
  const p = phase();
  $('story').textContent = story(p, {
    t: state.t,
    lump: lumpSize(state, spring),
    coils: spring.n,
    collapse: state.closedAt,
  });
  if (state.closedAt !== null) {
    $('r-sim').textContent = `${seconds(state.closedAt)} in the simulation of ${spring.n} coils`;
  }
  drawStage(stage.getContext('2d'), {
    x: state.x,
    held,
    floor,
    bottom0: exact.length,
    centre: centreOfMass(state, spring),
    ball: held ? 0 : (G * state.t * state.t) / 2,
    weight: spring.weight,
  }, palette);
  drawChart(chartCanvas.getContext('2d'), {
    tEnd: landingTime(),
    depthEnd: floor,
    collapse: exact.collapse,
    continuum: exact,
    samples,
  }, palette);
}

function frame(now) {
  if (!held && !paused && !run.landed) {
    if (last !== null) {
      // A gap of more than half a second (a hidden tab) pauses the drop.
      const dt = (now - last) / 1000;
      if (dt <= 0.5) run.advance(dt * Number($('speed').value), sample);
    }
    last = now;
    draw();
    if (run.landed) $('run').disabled = true;
  } else {
    last = null;
  }
  requestAnimationFrame(frame);
}

for (const el of Object.values(controls)) el.addEventListener('input', setUp);

$('drop').addEventListener('click', () => {
  if (!held) return;
  held = false;
  $('drop').disabled = true;
  $('run').disabled = false;
  draw();
});

$('run').addEventListener('click', () => {
  paused = !paused;
  $('run').textContent = paused ? 'Resume' : 'Pause';
});

$('again').addEventListener('click', setUp);

setUp();
requestAnimationFrame(frame);
