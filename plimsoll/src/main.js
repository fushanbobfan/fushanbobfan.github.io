import { hullOf } from './hulls.js';
import { makeSection, floatAt, upright, gzCurve, curveFeatures } from './hydrostatics.js';
import { advance, settled, rollPeriod, wrap } from './roll.js';
import { drawScene, drawCurve, curveFrame } from './draw.js';
import { knCurve, check, highestPassingKg } from './criteria.js';
import { DEPTH } from './hulls.js';
import {
  metres, degrees, seconds, displacement, moment, heelLabel, leverLabel, story, outcome, ruleValue, limitSentence,
} from './readout.js';

const DEG = Math.PI / 180;
const $ = (id) => document.getElementById(id);
const controls = { hull: $('hull'), draft: $('draft'), kg: $('kg'), heel: $('heel'), speed: $('speed') };
const scene = $('scene');
const curveCanvas = $('curve');
const storyEl = $('story');
const release = $('release');

export const PRESETS = {
  stiff: { hull: 'cargo', draft: 3, kg: 3, heel: 20 },
  tender: { hull: 'cargo', draft: 3, kg: 4.6, heel: 20 },
  loll: { hull: 'barge', draft: 3, kg: 4.6, heel: 3 },
  capsize: { hull: 'barge', draft: 3, kg: 5, heel: 2 },
  catamaran: { hull: 'catamaran', draft: 2, kg: 4, heel: 20 },
};

function colours() {
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  return {
    paper: v('--paper'), panel: v('--panel'), ink: v('--ink'), muted: v('--muted'), rule: v('--rule'),
    accent: v('--accent'), hull: v('--hull'), wet: v('--wet'), water: v('--water'), surface: v('--surface'),
    weight: v('--weight'), buoy: v('--buoy'), right: v('--right'), wrong: v('--wrong'),
    rightFill: v('--right-fill'), wrongFill: v('--wrong-fill'),
  };
}
let palette = colours();
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  palette = colours();
  draw();
});

let section = null;
let sectionKey = '';
let curve = null;
let features = null;
let figures = null;
// KN depends on the hull and draft only; the rules are checked from it for
// whatever height of G is set.
let cross = null;
let crossKey = '';
let limit = null;
// The heel in radians, kept exact while the ship rolls; the slider shows it
// rounded.
let phi = Number(controls.heel.value) * DEG;
let roll = null;
let lastTime = 0;
let frame = 0;
let result = '';

function rebuild() {
  const key = `${controls.hull.value}|${controls.draft.value}|${controls.kg.value}`;
  if (key === sectionKey) return;
  sectionKey = key;
  section = makeSection(hullOf(controls.hull.value).outline, Number(controls.draft.value), Number(controls.kg.value));
  curve = gzCurve(section);
  features = curveFeatures(section, curve);
  figures = upright(section);
  const key2 = `${controls.hull.value}|${controls.draft.value}`;
  if (key2 !== crossKey) {
    crossKey = key2;
    cross = knCurve(section.outline, section.draft);
    limit = highestPassingKg(cross, DEPTH);
  }
}

function showRules() {
  const body = $('rules-body');
  const rows = check(cross, section.kg);
  body.innerHTML = rows.map((r) => `<tr><td>${r.text}</td><td>${ruleValue(r.need, r.unit)}</td>`
    + `<td>${ruleValue(r.have, r.unit)}</td><td class="${r.pass ? 'pass' : 'fail'}">${r.pass ? 'passes' : 'fails'}</td></tr>`).join('');
  $('limit').textContent = limitSentence(limit, section.kg, DEPTH);
  const button = $('to-limit');
  button.disabled = limit === null;
}

function draw() {
  rebuild();
  const float = floatAt(section, phi);
  // GZ is odd in the heel; the page shows the righting lever, positive when
  // the pair of forces turns the ship back, whichever side it leans to.
  const righting = Math.sign(phi || 1) * float.gz;
  $('draft-value').textContent = metres(section.draft, 1);
  $('kg-value').textContent = metres(section.kg);
  $('heel-value').textContent = heelLabel(phi);

  drawScene(scene.getContext('2d'), {
    float,
    righting,
    palette,
    metres: { heel: heelLabel(phi), lever: leverLabel(righting) },
  });
  // The curve runs 0 to 180 degrees; a heel to the right shows at the same
  // angle.
  drawCurve(curveCanvas.getContext('2d'), {
    curve,
    heel: Math.abs(phi / DEG),
    gz: righting,
    gm: figures.gm,
    features,
    palette,
  });

  $('r-displacement').textContent = displacement(section.displaced);
  $('r-kb').textContent = metres(figures.kb);
  $('r-bm').textContent = metres(figures.bm);
  $('r-km').textContent = metres(figures.km);
  $('r-gm').textContent = metres(figures.gm);
  $('r-gz').textContent = metres(righting);
  $('r-moment').textContent = moment(section.displaced, righting);
  $('r-max').textContent = features.maxGz === null ? 'none: it never rights itself'
    : `${metres(features.maxGz)} at ${degrees(features.maxAt)}`;
  $('r-loll').textContent = features.loll === null ? 'none' : degrees(features.loll, 1);
  $('r-vanishing').textContent = features.vanishing === null ? 'none' : degrees(features.vanishing, 1);
  $('r-period').textContent = seconds(rollPeriod(figures.gm));

  showRules();
  const sentence = story({ phi, gz: righting, gm: figures.gm, area: section.displaced, bAbove: float.b[1] > 0 });
  storyEl.textContent = roll ? sentence : result || sentence;
}

function setHeel(deg) {
  phi = wrap(deg * DEG);
  controls.heel.value = String(Math.round((phi / DEG) * 2) / 2);
}

function stop(message = '') {
  roll = null;
  cancelAnimationFrame(frame);
  frame = 0;
  release.textContent = 'Let go';
  storyEl.setAttribute('aria-live', 'polite');
  result = message;
}

function tick(time) {
  if (!roll) return;
  // A long gap between frames (a hidden tab) does not jump the roll ahead.
  const dt = Math.min(0.1, Math.max(0, (time - lastTime) / 1000));
  lastTime = time;
  roll = advance(section, roll, dt * Number(controls.speed.value));
  setHeel(roll.phi / DEG);
  phi = roll.phi;
  if (settled(section, roll)) {
    stop(outcome(phi, features));
    draw();
    return;
  }
  draw();
  frame = requestAnimationFrame(tick);
}

function start() {
  if (roll) return;
  result = '';
  roll = { phi, omega: 0 };
  release.textContent = 'Stop';
  // Announce only the outcome, not every sentence along the way.
  storyEl.setAttribute('aria-live', 'off');
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

release.addEventListener('click', () => {
  if (roll) {
    stop();
    draw();
  } else {
    start();
  }
});

controls.heel.addEventListener('input', () => {
  stop();
  phi = Number(controls.heel.value) * DEG;
  draw();
});

for (const c of [controls.draft, controls.kg]) {
  c.addEventListener('input', () => {
    stop();
    draw();
  });
}

// Set G to the highest height that passes, on the slider's 5 cm steps.
$('to-limit').addEventListener('click', () => {
  if (limit === null) return;
  stop();
  const step = Number(controls.kg.step);
  const min = Number(controls.kg.min);
  const kg = Math.max(min, min + Math.floor((limit - min) / step + 1e-9) * step);
  controls.kg.value = kg.toFixed(2);
  draw();
});

controls.hull.addEventListener('change', () => {
  stop();
  const hull = hullOf(controls.hull.value);
  controls.draft.value = String(hull.draft);
  controls.kg.value = String(hull.kg);
  draw();
});

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    stop();
    controls.hull.value = p.hull;
    controls.draft.value = String(p.draft);
    controls.kg.value = String(p.kg);
    setHeel(p.heel);
    draw();
  });
}

// Pointer position in canvas pixels.
function canvasX(canvas, event) {
  const r = canvas.getBoundingClientRect();
  return ((event.clientX - r.left) / r.width) * canvas.width;
}

// Dragging across the ship heels it: drag left to push the left side down.
let drag = null;
scene.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  stop();
  drag = { x: canvasX(scene, e), heel: phi / DEG };
  scene.setPointerCapture(e.pointerId);
});
scene.addEventListener('pointermove', (e) => {
  if (!drag) return;
  setHeel(drag.heel - (canvasX(scene, e) - drag.x) * 0.3);
  draw();
});
for (const type of ['pointerup', 'pointercancel']) scene.addEventListener(type, () => { drag = null; });

// Clicking or dragging on the curve picks a heel, keeping the side the ship
// leaned to when the drag began, even if the drag passes upright.
let picking = false;
let pickSide = 1;
function pick(e) {
  const f = curveFrame(curveCanvas.width, curveCanvas.height, curve);
  setHeel(pickSide * f.heel(canvasX(curveCanvas, e)));
  draw();
}
curveCanvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  stop();
  picking = true;
  pickSide = phi < 0 ? -1 : 1;
  curveCanvas.setPointerCapture(e.pointerId);
  pick(e);
});
curveCanvas.addEventListener('pointermove', (e) => {
  if (picking) pick(e);
});
for (const type of ['pointerup', 'pointercancel']) curveCanvas.addEventListener(type, () => { picking = false; });

draw();
