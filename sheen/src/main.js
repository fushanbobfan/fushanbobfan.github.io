import { peakReflectance, fringeWavelengths } from './optics.js';
import { WAVELENGTHS, filmColour, colourTable } from './colour.js';
import { drawLadder, drawSpectrum, ladderThickness } from './draw.js';
import { drawFrame, filmRect, heightAt } from './frame.js';
import { createRun, profile, filmThickness, blackDepth } from './drain.js';
import { nm, degrees, percent, hex, story, duration, drainStory } from './readout.js';
import { FILMS, filmOf } from './films.js';

const $ = (id) => document.getElementById(id);
const controls = { thickness: $('thickness'), angle: $('angle'), index: $('index'), kind: $('kind') };
const ladder = $('ladder');
const spectrumCanvas = $('spectrum');
// The strip shows 0 to 1500 nm. The slider and the colour table run to
// 3000 nm, the thickness of the draining film's foot when it is drawn.
const STRIP_THICKNESS = 1500;
const TABLE_THICKNESS = Number(controls.thickness.max);

let table = null;
let tableKey = '';
// The draining film is always a soap film, so it keeps its own table.
let frameTable = null;
let frameKey = '';

function colours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    paper: v('--paper'), ink: v('--ink'), muted: v('--muted'), rule: v('--rule'), accent: v('--accent'),
    frame: v('--film-edge'),
  };
}
let palette = colours();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  palette = colours();
  update();
});

function settings() {
  return {
    thickness: Number(controls.thickness.value),
    theta: (Number(controls.angle.value) * Math.PI) / 180,
    film: filmOf(controls.kind.value, Number(controls.index.value)),
  };
}

function update() {
  const { thickness, theta, film } = settings();
  $('thickness-value').textContent = nm(thickness);
  $('angle-value').textContent = degrees(theta);
  $('index-value').textContent = film.film.toFixed(2);

  // The strip is the slow part, so it is redone only when the film or the
  // angle changes, not the thickness.
  const key = `${controls.kind.value}|${film.film}|${theta}`;
  if (key !== tableKey) {
    table = colourTable(film, theta, TABLE_THICKNESS, 1);
    tableKey = key;
  }
  drawLadder(ladder.getContext('2d'), { table, maxThickness: STRIP_THICKNESS, thickness, palette });

  const colour = filmColour(film, theta, thickness);
  const fringes = fringeWavelengths(film, theta, thickness);
  const peak = peakReflectance(film, theta);
  drawSpectrum(spectrumCanvas.getContext('2d'), {
    wavelengths: WAVELENGTHS,
    spectrum: colour.spectrum,
    peak,
    dark: fringes.dark,
    bright: fringes.bright,
    palette,
  });

  const swatch = hex(colour.rgb);
  $('swatch').style.background = swatch;
  $('swatch').setAttribute('aria-label', `The film's colour, ${swatch}`);
  $('r-thickness').textContent = nm(thickness);
  $('r-path').textContent = nm(fringes.path);
  $('r-peak').textContent = percent(peak);
  $('r-hex').textContent = swatch;
  $('story').textContent = story(fringes);
  drawDrain();
}

for (const input of [controls.thickness, controls.angle, controls.index]) input.addEventListener('input', update);

// A new kind of film starts at its usual index.
function setKind(kind) {
  controls.kind.value = kind;
  controls.index.value = String(FILMS[kind].film);
}
controls.kind.addEventListener('change', () => {
  setKind(controls.kind.value);
  update();
});

// The jumps name the colour of a soap film seen straight on, so they also
// set the angle and the index back to that.
for (const button of document.querySelectorAll('[data-thickness]')) {
  button.addEventListener('click', () => {
    controls.thickness.value = button.dataset.thickness;
    controls.angle.value = '0';
    setKind('soap');
    update();
  });
}

// Pick a thickness by pointing at the strip.
function pick(event) {
  const rect = ladder.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * ladder.width;
  controls.thickness.value = String(Math.round(ladderThickness(x, ladder.width, STRIP_THICKNESS)));
  update();
}
ladder.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  ladder.setPointerCapture?.(event.pointerId);
  pick(event);
});
ladder.addEventListener('pointermove', (event) => {
  if (event.buttons & 1) pick(event);
});


// The draining film.
const frame = $('frame');
const drainControls = { tau: $('tau'), pace: $('pace') };
let run = createRun(Number(drainControls.tau.value));
let playing = false;
let lastFrame = null;
let probe = null;
// The pending animation frame, so that pausing and resuming never leaves
// two loops running.
let frameRequest = null;
const column = new Float64Array(filmRect(frame.width, frame.height).h);

function drawDrain() {
  const tau = Number(drainControls.tau.value);
  $('tau-value').textContent = duration(tau);
  profile(column.length, run.t, tau, column);
  const labels = [0.1, 0.25, 0.5, 0.75, 1].map((s) => ({ s, text: nm(filmThickness(s, run.t, tau)) }));
  const theta = (Number(controls.angle.value) * Math.PI) / 180;
  if (frameKey !== String(theta)) {
    frameTable = colourTable(FILMS.soap, theta, TABLE_THICKNESS, 1);
    frameKey = String(theta);
  }
  drawFrame(frame.getContext('2d'), { table: frameTable, column, probe, labels, palette });
  const foot = filmThickness(1, run.t, tau);
  const black = blackDepth(run.t, tau);
  $('r-time').textContent = duration(run.t);
  $('r-foot').textContent = nm(foot);
  $('r-black').textContent = `${Math.round(black * 100)}% of the way`;
  $('drain-story').textContent = drainStory({ foot, black, done: run.done });
  $('play').textContent = playing ? 'Pause' : run.done ? 'Play again' : 'Play';
}

function tick(now) {
  frameRequest = null;
  if (!playing) return;
  const gap = lastFrame == null ? 0 : (now - lastFrame) / 1000;
  lastFrame = now;
  run.advance(gap, Number(drainControls.pace.value));
  if (run.done) playing = false;
  followProbe();
  if (playing) frameRequest = requestAnimationFrame(tick);
}

function setPlaying(on) {
  playing = on;
  lastFrame = null;
  if (!on && frameRequest != null) {
    cancelAnimationFrame(frameRequest);
    frameRequest = null;
  }
  drawDrain();
  if (on && frameRequest == null) frameRequest = requestAnimationFrame(tick);
}

$('play').addEventListener('click', () => {
  if (!playing && run.done) run.restart();
  setPlaying(!playing);
});
$('restart').addEventListener('click', () => {
  run.restart();
  followProbe();
});
drainControls.tau.addEventListener('input', () => {
  // Keep the film's stage: the same share of the run, on the new clock.
  const share = run.share;
  run = createRun(Number(drainControls.tau.value));
  run.seek(share);
  followProbe();
});

// Point at the film to read its thickness there. While the film plays, the
// strip and spectrum follow the thickness at the pointed height.
function followProbe() {
  if (probe == null) {
    drawDrain();
    return;
  }
  const h = filmThickness(probe, run.t, Number(drainControls.tau.value));
  // The strip and spectrum then describe the soap film being pointed at.
  if (controls.kind.value !== 'soap' || Number(controls.index.value) !== FILMS.soap.film) setKind('soap');
  controls.thickness.value = String(Math.min(TABLE_THICKNESS, Math.round(h)));
  update();
}
function pointFilm(event) {
  const rect = frame.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * frame.width;
  const y = ((event.clientY - rect.top) / rect.height) * frame.height;
  probe = heightAt(x, y, frame.width, frame.height);
  followProbe();
}
frame.addEventListener('pointermove', pointFilm);
frame.addEventListener('pointerdown', pointFilm);
frame.addEventListener('pointerleave', () => {
  probe = null;
  drawDrain();
});

update();
