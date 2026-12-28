import { allGive, bestLean, bricksFor, middles, reachOf, seams, weakest } from './stack.js';
import { brickAt, drawFall, drawStack, heightOf, scaleFor } from './draw.js';
import { fallText, reachText, seamText, topText } from './readout.js';
import { $, at, collapse, colours, print, surface, whenLooksChange } from './page.js';
import './yard.js';

const canvas = $('scene');
const scene = surface(canvas);

let steps = [];
// How far they lean together, in percent, or null once one was pushed by hand.
let share = 100;
// The last stack that stood, to go back to.
let stood = null;
let chosen = 0;
// The falling bricks, and the seam that gave way.
let world = null;
let broken = -1;
let held = null;

function draw() {
  if (world) drawFall(scene, world.bodies, chosen, colours());
  else drawStack(scene, { xs: middles(steps), found: seams(steps), reach: reachOf(steps), chosen, print: print(canvas) }, colours());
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
  world?.stop();
  world = null;
  chosen = Math.min(chosen, steps.length - 1);
  broken = weakest(steps);
  if (broken < 0) stood = { steps: [...steps], share };
  else {
    held = null;
    world = collapse(middles(steps).map((x, k) => ({ x, y: heightOf(k, steps.length) })), draw);
  }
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

canvas.addEventListener('pointerdown', (event) => {
  if (event.button || held || world) return;
  const [x, y] = at(canvas, event);
  const found = brickAt(middles(steps), x, y);
  if (found < 0) return;
  canvas.setPointerCapture(event.pointerId);
  chosen = found;
  held = { id: event.pointerId, x, from: steps[chosen] };
  tell();
  draw();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId === held?.id) pushOne(held.from + (at(canvas, event)[0] - held.x) / scaleFor(steps.length));
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === held?.id) held = null;
  });
}
whenLooksChange(draw);

for (const reach of [1, 2, 3, 4, 5, 10]) {
  const row = document.createElement('tr');
  row.innerHTML = `<td>${reach} brick length${reach > 1 ? 's' : ''}</td><td>${bricksFor(reach).toLocaleString('en-US')}</td>`;
  $('costs').append(row);
}

leanAll();
