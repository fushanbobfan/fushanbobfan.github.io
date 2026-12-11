import { spot, measure, gapExtent, sunImage, heightForRatio } from './optics.js';
import { GRID, makeMask } from './shapes.js';
import {
  formatLength, formatPercent, formatEclipse, heightFromSlider, sliderFromHeight, story, canopyStory, MAX_HEIGHT,
} from './readout.js';
import { cellAt, drawGap, drawGapOutline, drawLadder, drawScaleBar, drawSky, paintSpot, panelAt } from './draw.js';
import { ladder } from './ladder.js';
import { CANOPY_GRID, countSpots, floor, makeCanopy } from './canopy.js';

const $ = (id) => document.getElementById(id);

export const PRESETS = {
  near: { shape: 'triangle', width: 4, height: 0.2, elevation: 90, eclipse: 0 },
  metre: { shape: 'triangle', width: 4, height: 1, elevation: 90, eclipse: 0 },
  tree: { shape: 'triangle', width: 2, height: 8, elevation: 90, eclipse: 0 },
  evening: { shape: 'ragged', width: 2, height: 8, elevation: 25, eclipse: 0 },
  eclipse: { shape: 'ragged', width: 2, height: 8, elevation: 60, eclipse: 0.6 },
  slit: { shape: 'slit', width: 6, height: 4, elevation: 90, eclipse: 0 },
  star: { shape: 'star', width: 3, height: 16, elevation: 90, eclipse: 0 },
};

const state = { floor: null, floorKey: '', rungs: [], rungsKey: '', seed: 7, canopy: makeCanopy({ seed: 7 }), mask: makeMask('triangle'), pending: 0, painting: null, last: null, down: false, coarse: false, settle: 0 };

function colours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  return {
    leaf: v('--leaf', '#2f4a2c'),
    sky: v('--sky', '#cfe3f2'),
    grid: v('--grid', 'rgba(0,0,0,0.12)'),
    shade: v('--shade', '#3c4a35'),
    sun: v('--sunlit', '#f3e3b0'),
    outline: v('--accent', '#b5482d'),
    label: v('--label', '#ffffff'),
    panel: v('--panel', '#fbfaf6'),
    ink: v('--ink', '#23271f'),
    muted: v('--muted', '#5f6659'),
    sunDisc: v('--sun-disc', '#fff4c8'),
    moon: v('--moon', '#b9d2e6'),
  };
}

function settings() {
  return {
    width: Number($('width').value) / 100,
    height: heightFromSlider($('height').value),
    elevation: Number($('elevation').value),
    eclipse: Number($('eclipse').value),
    scaled: $('brightness').value === 'scaled',
  };
}

// While a slider or the brush is moving, draw the spot on a coarser grid
// so the page keeps up; a full-detail drawing follows once it stops.
const FINE = 160;
const COARSE = 96;

function render() {
  state.pending = 0;
  const m = state.coarse ? COARSE : FINE;
  state.coarse = false;
  const s = settings();
  const c = colours();
  $('width-value').textContent = formatLength(s.width);
  $('gap-size').textContent = formatLength(s.width);
  $('height-value').textContent = formatLength(s.height);
  $('elevation-value').textContent = s.elevation === 90 ? '90°, straight overhead' : `${s.elevation}°`;
  $('eclipse-value').textContent = formatEclipse(s.eclipse);

  drawGap($('gap').getContext('2d'), state.mask, GRID, c);
  drawSky($('sky').getContext('2d'), s.eclipse, 45, c);

  const gap = gapExtent(state.mask, GRID, s.width);
  const result = spot({
    mask: state.mask, n: GRID, gapWidth: s.width, height: s.height, elevation: s.elevation, eclipse: s.eclipse, m,
  });
  const stats = measure(result);
  const ground = $('ground').getContext('2d');
  paintSpot(ground, result, c, s.scaled && stats.peak > 0 ? stats.peak : 1);
  drawGapOutline(ground, state.mask, GRID, s.width, result.half, c.outline);
  drawScaleBar(ground, result.half, c);

  const image = sunImage(s.height, s.elevation);
  $('r-sun').textContent = s.elevation < 75
    ? `${formatLength(2 * image.across)} by ${formatLength(2 * image.along)}`
    : `${formatLength(2 * image.across)} across`;
  $('r-spot').textContent = stats.peak > 0 ? `${formatLength(stats.width)} by ${formatLength(stats.length)}` : '–';
  $('r-peak').textContent = stats.peak > 0 ? `${formatPercent(stats.peak)} of open sunlight` : '–';
  $('r-round').textContent = gap.area > 0 ? formatLength(heightForRatio(4, s.elevation, gap)) : '–';
  drawRungs(s, gap, c, m);
  drawFloor(s, c, m);
  $('story').textContent = story({ gap, height: s.height, elevation: s.elevation, eclipse: s.eclipse, stats });
}

// The ladder: the rung nearest the chosen height, on a log scale, is
// outlined.
function drawRungs(s, gap, c, m) {
  if (!(gap.area > 0)) {
    state.rungs = [];
    state.rungsKey = '';
    const ctx = $('ladder').getContext('2d');
    ctx.fillStyle = c.panel;
    ctx.fillRect(0, 0, $('ladder').width, $('ladder').height);
    $('ladder-note').textContent = '';
    return;
  }
  // The rungs depend on the gap and the Sun, not on the chosen height, so a
  // height change only moves the outline.
  const detail = m === FINE ? 72 : 48;
  const key = [state.mask.join(''), s.width, s.elevation, s.eclipse, detail].join('|');
  if (key !== state.rungsKey) {
    state.rungs = ladder({
      mask: state.mask, n: GRID, gapWidth: s.width, gap, elevation: s.elevation, eclipse: s.eclipse, m: detail,
    });
    state.rungsKey = key;
  }
  let current = 0;
  state.rungs.forEach((r, k) => {
    if (Math.abs(Math.log(r.height / s.height)) < Math.abs(Math.log(state.rungs[current].height / s.height))) current = k;
  });
  drawLadder($('ladder').getContext('2d'), state.rungs, {
    mask: state.mask, n: GRID, gapWidth: s.width, colours: c, scaled: s.scaled, current,
  });
  const top = state.rungs.at(-1).height;
  $('ladder-note').textContent = top > MAX_HEIGHT
    ? `This gap needs ${formatLength(top)} for the last panel, taller than most trees.`
    : '';
}

// The floor under the canopy patch, a metre across.
const CANOPY_WIDTH = 1;

function drawFloor(s, c, m) {
  drawGap($('canopy').getContext('2d'), state.canopy, CANOPY_GRID, c, { grid: false });
  // The floor depends on the canopy and the Sun, not on the single gap, so
  // painting the gap or changing its size reuses it; while a slider moves it
  // is drawn coarser still, being the slowest view on the page.
  const detail = m === FINE ? FINE : 64;
  const key = [state.seed, s.height, s.elevation, s.eclipse].join('|');
  if (key !== state.floorKey || state.floor.detail < detail) {
    const result = floor({
      mask: state.canopy, width: CANOPY_WIDTH, height: s.height, elevation: s.elevation, eclipse: s.eclipse, m: detail,
    });
    state.floor = { result, stats: measure(result), spots: countSpots(result), detail };
    state.floorKey = key;
  }
  const { result, stats, spots } = state.floor;
  const ctx = $('floor').getContext('2d');
  paintSpot(ctx, result, c, s.scaled && stats.peak > 0 ? stats.peak : 1);
  drawScaleBar(ctx, result.half, c);
  $('canopy-story').textContent = canopyStory({
    height: s.height, elevation: s.elevation, eclipse: s.eclipse,
    spots, peak: stats.peak, mean: stats.total / CANOPY_WIDTH ** 2,
  });
}

function schedule() {
  if (!state.pending) state.pending = requestAnimationFrame(render);
}

function scheduleWhileMoving() {
  state.coarse = true;
  schedule();
  clearTimeout(state.settle);
  state.settle = setTimeout(schedule, 180);
}

function setShape(shape) {
  if (shape !== 'custom') state.mask = makeMask(shape);
  $('shape').value = shape;
  schedule();
}

function applyPreset(p) {
  $('width').value = String(p.width);
  $('height').value = String(sliderFromHeight(p.height));
  $('elevation').value = String(p.elevation);
  $('eclipse').value = String(p.eclipse);
  setShape(p.shape);
}

function paintAt(event) {
  const cell = cellAt($('gap'), event.clientX, event.clientY, GRID);
  if (!cell) return;
  if (state.painting === null) state.painting = state.mask[cell[1] * GRID + cell[0]] ? 0 : 1;
  // A quick drag skips cells between pointer events; fill in the line.
  const from = state.last || cell;
  const steps = Math.max(Math.abs(cell[0] - from[0]), Math.abs(cell[1] - from[1]));
  for (let s = 0; s <= steps; s++) {
    const t = steps ? s / steps : 0;
    const i = Math.round(from[0] + (cell[0] - from[0]) * t);
    const j = Math.round(from[1] + (cell[1] - from[1]) * t);
    state.mask[j * GRID + i] = state.painting;
  }
  state.last = cell;
  $('shape').value = 'custom';
  scheduleWhileMoving();
}

for (const id of ['width', 'height', 'elevation', 'eclipse']) $(id).addEventListener('input', scheduleWhileMoving);
$('brightness').addEventListener('change', schedule);
$('shape').addEventListener('change', () => setShape($('shape').value));
$('clear').addEventListener('click', () => {
  state.mask.fill(0);
  $('shape').value = 'custom';
  schedule();
});
$('fill').addEventListener('click', () => {
  state.mask.fill(1);
  $('shape').value = 'custom';
  schedule();
});
for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => applyPreset(PRESETS[button.dataset.preset]));
}

const canvas = $('gap');
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  state.painting = null;
  state.last = null;
  state.down = true;
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('painting');
  paintAt(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (state.down) paintAt(e);
});
const stop = () => {
  canvas.classList.remove('painting');
  state.down = false;
  state.painting = null;
  state.last = null;
};
canvas.addEventListener('pointerup', stop);
canvas.addEventListener('pointercancel', stop);

$('ladder').addEventListener('click', (e) => {
  const strip = $('ladder');
  const box = strip.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * strip.width;
  const k = panelAt(x, strip.width, state.rungs.length || 1);
  const rung = state.rungs[k];
  if (!rung) return;
  const h = Math.min(MAX_HEIGHT, Math.max(heightFromSlider(0), rung.height));
  $('height').value = String(sliderFromHeight(h));
  schedule();
});

$('reseed').addEventListener('click', () => {
  state.seed += 1;
  state.canopy = makeCanopy({ seed: state.seed });
  schedule();
});

const scheme = window.matchMedia('(prefers-color-scheme: dark)');
scheme.addEventListener('change', schedule);

render();
