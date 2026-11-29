import { makeSpring, continuum, systemCentre, lumpSize, weightRadius, collapseFormula, kickFormula, G } from './spring.js';
import { createRun } from './run.js';
import { seconds, grams, metres, stiffness, speed, story, compare } from './readout.js';
import { drawStage, drawChart, drawPaths, pathCoils } from './draw.js';

const $ = (id) => document.getElementById(id);
const controls = { mass: $('mass'), stiffness: $('stiffness'), closed: $('closed'), weight: $('weight') };
const stage = $('stage');
const chartCanvas = $('chart');
const pathsCanvas = $('paths');
// The floor lies this far below where the bottom of the spring hangs.
const DROP_ROOM = 0.5;

let spring = null;
let exact = null;
let run = null;
let floor = 1;
// Where the bottom coil stops: the floor less the weight's diameter.
let landing = 1;
let samples = [];
// The coils that get a line in the chart of every coil's path.
let traced = [];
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
    centre: systemCentre(state, spring),
    ball: (G * state.t * state.t) / 2,
    coils: traced.map((i) => state.x[i]),
  });
}

// Time for the continuum spring's bottom to reach where it lands.
function landingTime() {
  const v = G * exact.collapse;
  const room = landing - exact.length;
  const s = (-v + Math.sqrt(v * v + 2 * G * room)) / G;
  return exact.collapse + s;
}

function setUp() {
  spring = makeSpring({
    mass: Number(controls.mass.value) / 1000,
    stiffness: Number(controls.stiffness.value),
    closedLength: Number(controls.closed.value) / 100,
    weight: Number(controls.weight.value) / 1000,
  });
  exact = continuum(spring);
  const r = weightRadius(spring.weight);
  floor = exact.length + 2 * r + DROP_ROOM;
  landing = floor - 2 * r;
  run = createRun(spring, landing);
  traced = pathCoils(spring.n, 4);
  samples = [];
  sample(run.state);
  held = true;
  last = null;
  $('mass-value').textContent = grams(spring.mass);
  $('stiffness-value').textContent = stiffness(spring.stiffness);
  $('closed-value').textContent = metres(spring.closedLength);
  $('weight-value').textContent = spring.weight > 0 ? grams(spring.weight) : 'none';
  $('r-length').textContent = metres(exact.length);
  $('r-collapse').textContent = `${seconds(exact.collapse)}, ${collapseFormula(spring.weight)}`;
  $('r-compare').textContent = compare(exact);
  $('r-kick').textContent = `${speed(exact.kick)}, ${kickFormula(spring.weight)}, at once in the smooth rope; `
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
    weight: spring.weight,
  });
  if (state.closedAt !== null) {
    $('r-sim').textContent = `${seconds(state.closedAt)} in the simulation of ${spring.n} coils`;
  }
  drawStage(stage.getContext('2d'), {
    x: state.x,
    held,
    floor,
    bottom0: exact.length,
    centre: systemCentre(state, spring),
    ball: held ? 0 : (G * state.t * state.t) / 2,
    weightRadius: weightRadius(spring.weight),
  }, palette);
  drawChart(chartCanvas.getContext('2d'), {
    tEnd: landingTime(),
    depthEnd: floor,
    collapse: exact.collapse,
    continuum: exact,
    samples,
  }, palette);
  drawPaths(pathsCanvas.getContext('2d'), {
    tEnd: landingTime(),
    depthEnd: floor,
    collapse: exact.collapse,
    // Where the rope's lump edge stands: the point x(ξ_f) it has reached.
    edge: (t) => exact.at(exact.front(t)),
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

for (const button of document.querySelectorAll('[data-mass]')) {
  button.addEventListener('click', () => {
    for (const [key, el] of Object.entries(controls)) el.value = button.dataset[key];
    setUp();
  });
}

setUp();
requestAnimationFrame(frame);
