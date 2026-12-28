import { allGive, bestLean, bricksFor, middles, reachOf, seams, weakest } from './stack.js';
import { advance, release, settled } from './fall.js';
import { COLOURS, SCENE, brickAt, drawFall, drawStack, heightOf, scaleFor } from './draw.js';
import { fallText, reachText, seamText, topText } from './readout.js';

const $ = (id) => document.getElementById(id);
const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// Draw at the screen's own resolution while keeping the drawing's coordinates.
const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
const canvas = $('scene');
canvas.width = SCENE.width * ratio;
canvas.height = SCENE.height * ratio;
const scene = canvas.getContext('2d');
scene.scale(ratio, ratio);

let steps = [];
// How far they lean together, in percent, or null once one was pushed by hand.
let share = 100;
// The last stack that stood, to go back to.
let stood = null;
let chosen = 0;
// The falling bricks, and the seam that gave way.
let world = null;
let broken = -1;
let frame = 0;
let waiting = 0;
let last = null;
let held = null;

// On a phone the picture shrinks, and its lettering must not.
const print = () => Math.min(2.2, Math.max(1, (SCENE.width * 0.7) / canvas.getBoundingClientRect().width));
const colours = () => COLOURS[darkness?.matches ? 'dark' : 'light'];

function draw() {
  if (world) drawFall(scene, world.bodies, chosen, colours());
  else drawStack(scene, { xs: middles(steps), found: seams(steps), reach: reachOf(steps), chosen, print: print() }, colours());
}

function fall(time) {
  // A page in the background gets no frames, so never catch up on more than a moment.
  advance(world, last === null ? 0 : Math.min(0.05, (time - last) / 1000));
  last = time;
  draw();
  frame = settled(world) ? 0 : requestAnimationFrame(fall);
}

// Long enough for the tallest stack to come to rest.
const PATIENCE = 20;

function letGo(xs) {
  held = null;
  world = release(xs.map((x, k) => ({ x, y: heightOf(k, xs.length) })));
  last = null;
  if (stillness?.matches) {
    // This takes a moment, so wait until the slider rests.
    waiting = setTimeout(() => {
      for (let t = 0; t < PATIENCE && !settled(world); t += 0.05) advance(world, 0.05);
      draw();
    }, 150);
  } else {
    frame = requestAnimationFrame(fall);
  }
}

function tell() {
  const xs = middles(steps);
  $('bricks').value = String(steps.length);
  $('bricks-value').textContent = String(steps.length);
  $('chosen').max = String(steps.length);
  $('chosen').value = String(chosen + 1);
  $('chosen-value').textContent = String(chosen + 1);
  $('step').value = (steps[chosen] * 100).toFixed(1);
  $('step-value').textContent = steps[chosen].toFixed(3).replace('-', '−');
  $('step').setAttribute('aria-valuetext', `${$('step-value').textContent} brick lengths`);
  if (share !== null) $('share').value = String(share);
  $('share-value').textContent = share === null ? 'by hand' : `${share}% of the limit`;
  $('reach').textContent = world ? fallText(broken, steps.length, allGive(steps)) : reachText(steps.length, reachOf(steps));
  $('seam').textContent = world ? '' : seamText(chosen, steps.length, seams(steps)[chosen].spare);
  $('clear').textContent = world ? '' : topText(xs);
}

// Set up the stack as `steps` has it, and let it fall if it must.
function build() {
  cancelAnimationFrame(frame);
  clearTimeout(waiting);
  frame = 0;
  world = null;
  chosen = Math.min(chosen, steps.length - 1);
  broken = weakest(steps);
  if (broken < 0) stood = { steps: [...steps], share };
  else letGo(middles(steps));
  tell();
  draw();
}

function leanAll() {
  share = Number($('share').value);
  steps = bestLean(Number($('bricks').value), share / 100);
  build();
}

function pushOne(length) {
  steps[chosen] = Math.max(-0.5, Math.min(0.75, length));
  share = null;
  build();
}

$('bricks').addEventListener('input', leanAll);
$('share').addEventListener('input', leanAll);
$('chosen').addEventListener('input', () => {
  chosen = Number($('chosen').value) - 1;
  tell();
  draw();
});
$('step').addEventListener('input', () => pushOne(Number($('step').value) / 100));
$('restore').addEventListener('click', () => {
  steps = [...stood.steps];
  share = stood.share;
  build();
});

const at = (event) => {
  const box = canvas.getBoundingClientRect();
  return [((event.clientX - box.left) * SCENE.width) / box.width, ((event.clientY - box.top) * SCENE.height) / box.height];
};
canvas.addEventListener('pointerdown', (event) => {
  if (event.button || held || world) return;
  const [x, y] = at(event);
  const found = brickAt(middles(steps), x, y);
  if (found < 0) return;
  canvas.setPointerCapture(event.pointerId);
  chosen = found;
  held = { id: event.pointerId, x, from: steps[chosen] };
  tell();
  draw();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId === held?.id) pushOne(held.from + (at(event)[0] - held.x) / scaleFor(steps.length));
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === held?.id) held = null;
  });
}
darkness?.addEventListener('change', draw);
addEventListener('resize', draw);

for (const reach of [1, 2, 3, 4, 5, 10]) {
  const row = document.createElement('tr');
  row.innerHTML = `<td>${reach} brick length${reach > 1 ? 's' : ''}</td><td>${bricksFor(reach).toLocaleString('en-US')}</td>`;
  $('costs').append(row);
}

leanAll();
