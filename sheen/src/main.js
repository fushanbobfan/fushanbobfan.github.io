import { peakReflectance, fringeWavelengths } from './optics.js';
import { WAVELENGTHS, filmColour, colourTable } from './colour.js';
import { drawLadder, drawSpectrum, ladderThickness } from './draw.js';
import { nm, degrees, percent, hex, story } from './readout.js';

const $ = (id) => document.getElementById(id);
const controls = { thickness: $('thickness'), angle: $('angle'), index: $('index') };
const ladder = $('ladder');
const spectrumCanvas = $('spectrum');
const MAX_THICKNESS = Number(controls.thickness.max);

let table = null;
let tableKey = '';

function colours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return { paper: v('--paper'), ink: v('--ink'), muted: v('--muted'), rule: v('--rule'), accent: v('--accent') };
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
    film: { above: 1, film: Number(controls.index.value), below: 1 },
  };
}

function update() {
  const { thickness, theta, film } = settings();
  $('thickness-value').textContent = nm(thickness);
  $('angle-value').textContent = degrees(theta);
  $('index-value').textContent = film.film.toFixed(2);

  // The strip is the slow part, so it is redone only when the film or the
  // angle changes, not the thickness.
  const key = `${film.film}|${theta}`;
  if (key !== tableKey) {
    table = colourTable(film, theta, MAX_THICKNESS, 1);
    tableKey = key;
  }
  drawLadder(ladder.getContext('2d'), { table, maxThickness: MAX_THICKNESS, thickness, palette });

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
}

for (const input of Object.values(controls)) input.addEventListener('input', update);

// The jumps name the colour of a soap film seen straight on, so they also
// set the angle and the index back to that.
for (const button of document.querySelectorAll('[data-thickness]')) {
  button.addEventListener('click', () => {
    controls.thickness.value = button.dataset.thickness;
    controls.angle.value = '0';
    controls.index.value = '1.33';
    update();
  });
}

// Pick a thickness by pointing at the strip.
function pick(event) {
  const rect = ladder.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * ladder.width;
  controls.thickness.value = String(Math.round(ladderThickness(x, ladder.width, MAX_THICKNESS)));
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

update();
