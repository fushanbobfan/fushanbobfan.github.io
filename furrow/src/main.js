import { fillRows, transverseWavelength, viewLength, waveSamples } from './wave.js';
import { ridgeProfile } from './ridge.js';
import { ARM_FROUDES, armAngle, biggestDrop, inverseFit } from './arms.js';
import { armsText, constructionText, froudeText, lengthText, speedOf, speedText, story } from './story.js';
import { drawArms, drawConstruction, drawOverlay, drawProfile, heightScale, shade } from './draw.js';

const $ = (id) => document.getElementById(id);
const BUDGET = 12; // milliseconds of wave sums per animation frame

const water = $('water');
const overlay = $('overlay');
const profileCanvas = $('profile');
const lengthInput = $('length');
const froudeInput = $('froude');

// The length slider moves in equal steps of log length, from 20 cm to 200 m.
const lengthFromSlider = (v) => 0.2 * 1000 ** (v / 100);
const sliderFromLength = (L) => (100 * Math.log(L / 0.2)) / Math.log(1000);

let settings = null;
let view = null;
let samples = null;
let grid = null;
let order = [];
let next = 0;
let lambda = 0;
let profile = null;
let scale = 0;
let scaledAt = -Infinity;
let pending = null;
let job = null;

function colours() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return {
    ink: get('--ink'), muted: get('--muted'), rule: get('--rule'), accent: get('--accent'),
    deep: get('--deep'), crest: get('--crest'),
  };
}

function read() {
  return { length: lengthFromSlider(Number(lengthInput.value)), froude: Number(froudeInput.value) };
}

function paintWater() {
  const ctx = water.getContext('2d');
  const c = colours();
  const pixels = shade(grid, scale, c.deep, c.crest);
  const image = ctx.createImageData(view.cols, view.rows);
  image.data.set(pixels);
  ctx.putImageData(image, 0, 0);
}

function paintLines() {
  drawOverlay(overlay.getContext('2d'), overlay.width, overlay.height, view,
    { length: settings.length, lambda, brightest: profile ? profile.brightest : null }, colours());
  if (profile) drawProfile(profileCanvas.getContext('2d'), profileCanvas.width, profileCanvas.height, profile, colours());
}

function describe() {
  const U = speedOf(settings);
  $('length-value').textContent = lengthText(settings.length);
  $('froude-value').textContent = `${froudeText(settings.froude)}, so ${speedText(U)}`;
  $('story').textContent = profile ? story(settings, profile.brightest) : '';
}

// Fill the grid a few rows at a time, from the track outwards, so the wake
// appears near the boat first and the page stays responsive.
function work() {
  job = null;
  const start = performance.now();
  while (next < order.length && performance.now() - start < BUDGET) {
    const r = order[next];
    fillRows(grid, samples, view, r, r + 1);
    next += 1;
  }
  // Rescaling sorts the grid, so it is done a few times a second, not every frame.
  if (next >= order.length || start - scaledAt > 250) {
    scale = heightScale(grid);
    scaledAt = start;
  }
  paintWater();
  if (next < order.length) job = requestAnimationFrame(work);
}

function rebuild() {
  if (pending) clearTimeout(pending);
  pending = null;
  settings = read();
  const U = speedOf(settings);
  lambda = transverseWavelength(U);
  const length = viewLength(U, settings.length, water.width);
  view = { cols: water.width, rows: water.height, length, width: (length * water.height) / water.width };
  const pixel = view.length / view.cols;
  samples = waveSamples(U, settings.length, 1201, { pixel });
  grid = new Float32Array(view.cols * view.rows).fill(NaN);
  order = [];
  for (let r = Math.ceil(view.rows / 2) - 1; r >= 0; r -= 1) order.push(r); // each row fills its mirror too
  next = 0;
  scaledAt = -Infinity;
  profile = ridgeProfile(U, settings.length, { cols: view.cols, pixel });
  describe();
  paintLines();
  paintArms();
  if (job) cancelAnimationFrame(job);
  job = requestAnimationFrame(work);
}

// While a slider moves only its readouts follow; the wake and the sentence
// about it wait until the slider rests, so they never describe another boat.
function schedule() {
  settings = read();
  profile = null;
  describe();
  if (pending) clearTimeout(pending);
  pending = setTimeout(rebuild, 120);
}

lengthInput.addEventListener('input', schedule);
froudeInput.addEventListener('input', schedule);

for (const button of document.querySelectorAll('[data-length]')) {
  button.addEventListener('click', () => {
    lengthInput.value = String(sliderFromLength(Number(button.dataset.length)));
    froudeInput.value = button.dataset.froude;
    rebuild();
  });
}

const thetaInput = $('theta');
const constructionCanvas = $('construction');

function paintConstruction() {
  const deg = Number(thetaInput.value);
  const { seen } = drawConstruction(constructionCanvas.getContext('2d'), constructionCanvas.width,
    constructionCanvas.height, (deg * Math.PI) / 180, colours());
  $('theta-value').textContent = `${deg}°`;
  $('construction-text').textContent = constructionText(deg, (seen * 180) / Math.PI);
}

thetaInput.addEventListener('input', paintConstruction);

// The chart of arm angle against speed is the same for every boat, so it is
// worked out once, in a worker when the browser has one, a point at a time.
const armsCanvas = $('arms');
const armPoints = [];

function paintArms() {
  const done = armPoints.length === ARM_FROUDES.length;
  const fit = done ? inverseFit(armPoints) : NaN;
  const current = profile && settings ? { froude: settings.froude, angle: profile.peak } : null;
  drawArms(armsCanvas.getContext('2d'), armsCanvas.width, armsCanvas.height, armPoints, fit, current, colours());
  $('arms-text').textContent = done ? armsText(armPoints, fit, biggestDrop(armPoints)) : `Working out the chart: ${armPoints.length} of ${ARM_FROUDES.length} speeds.`;
}

function addArmPoint(point) {
  armPoints.push(point);
  armPoints.sort((a, b) => a.froude - b.froude);
  paintArms();
}

function startArms() {
  try {
    const worker = new Worker(new URL('./arms-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => addArmPoint(event.data);
    worker.onerror = () => {
      worker.terminate();
      armsOnPage();
    };
    worker.postMessage({ cols: water.width });
  } catch {
    armsOnPage();
  }
}

// Without a worker, one speed at a time between the page's own work.
function armsOnPage() {
  armPoints.length = 0;
  let i = 0;
  const step = () => {
    if (i >= ARM_FROUDES.length) return;
    addArmPoint({ froude: ARM_FROUDES[i], angle: armAngle(ARM_FROUDES[i], water.width) });
    i += 1;
    setTimeout(step, 30);
  };
  setTimeout(step, 30);
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (grid) {
    paintWater();
    paintLines();
  }
  paintConstruction();
  paintArms();
});

rebuild();
paintConstruction();
startArms();
