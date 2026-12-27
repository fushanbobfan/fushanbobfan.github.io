import { TURN, WHEELS, trim, wheelOf } from './wheel.js';
import { flatFor, roadFor } from './road.js';
import { TOUCH, deepestCut } from './clearance.js';
import { ROADS, wheelFor } from './shapes.js';
import { SPOKES, drag, rimThrough, settle, spokesOf } from './own.js';
import { isTwin, jams, partnerFor } from './gears.js';
import { BENCH, CHART, COLOURS, MESH, SCENE, drawBench, drawMesh, drawScene, drawSpeeds, onBench, scaleFor, thumbnail } from './draw.js';
import { fromHash, toHash } from './link.js';
import { OWN_NOTE, noteText, paceText, pairText, passText, rideText, roadText } from './readout.js';

const $ = (id) => document.getElementById(id);
const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

// Draw at the screen's own resolution while keeping the drawing's coordinates.
const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
const surface = (element, width, height) => {
  element.width = width * ratio;
  element.height = height * ratio;
  const ctx = element.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
};
const canvas = $('scene');
const scene = surface(canvas, SCENE.width, SCENE.height);
const mesh = surface($('mesh'), MESH.width, MESH.height);
const speeds = surface($('speeds'), CHART.width, CHART.height);
const bench = surface($('bench'), BENCH.size, BENCH.size);

let wheel;
let fitted;
let level;
let cut;
// How far the back axle has come, in radii of the round wheel.
let distance = 0;
let last = null;
let frame = 0;
let held = null;
// The hand-drawn wheel, and the last place the pointer drew on it.
let spokes;
let pen = null;
// The partner of the wheel on the cart, and how far the wheel has turned beside it.
let pair;
let stuck;
let angle = 0;
// What the wheel was made from, for the address.
let made;
let writing = 0;

const flat = () => $('flat').checked;
// The flat ride takes a moment to work out, so only when it is wanted.
const road = () => (flat() ? (level ??= flatFor(wheel)) : fitted);

const colours = () => COLOURS[darkness?.matches ? 'dark' : 'light'];

function draw() {
  const ground = road();
  drawScene(scene, { wheel, road: ground, flat: flat(), distance, collides: cut }, colours());
  const part = distance / ground.length;
  $('place').value = String((part - Math.floor(part)) * 100);
}

function drawPair() {
  drawMesh(mesh, pair, angle, stuck, colours());
  drawSpeeds(speeds, pair, angle, colours());
  const part = angle / TURN;
  $('turn').value = String((part - Math.floor(part)) * 100);
}

function findPartner() {
  pair = partnerFor(wheel, Number($('laps').value));
  stuck = jams(pair);
  $('pair').textContent = pairText(pair, { stuck, twin: isTwin(pair) });
  drawPair();
}

function writeAddress() {
  clearTimeout(writing);
  history.replaceState(null, '', toHash({ made, flat: flat(), laps: Number($('laps').value) }));
}

// Browsers refuse to rewrite the address many times a second, so wait for a pause.
function keepAddress() {
  $('taken').textContent = '';
  clearTimeout(writing);
  writing = setTimeout(writeAddress, 300);
}

function tell() {
  const state = { flat: flat(), cut, height: road().depth };
  $('ride').textContent = rideText(state);
  $('pace').textContent = paceText(wheel, state);
}

// How wide the small pictures of a road are, beside 120 for a button.
const STRIP = 360;

// Put a wheel on the cart, `part` of a turn along. `key` is its button, if it has one.
function fit(next, note, { key = '', part = 0 } = {}) {
  wheel = next;
  fitted = roadFor(wheel);
  level = null;
  cut = deepestCut(wheel, fitted).depth > TOUCH;
  for (const button of $('wheels').children) button.setAttribute('aria-pressed', String(button.value === key));
  $('note').textContent = note;
  distance = part * road().length;
  tell();
  draw();
  // While a rim is being dragged the partner waits for the pointer to let go.
  if (!pen) findPartner();
  keepAddress();
}

function choose(key) {
  made = { wheel: key };
  fit(wheelOf(key), noteText(key), { key });
}

function layRoad() {
  const [shape, bumps, steep] = [$('shape').value, Number($('bumps').value), Number($('steep').value)];
  $('steep-value').textContent = `${steep}% of its length`;
  const fitting = wheelFor(shape, bumps, steep / 100);
  $('road-picture').innerHTML = thumbnail(fitting, roadFor(fitting), STRIP);
  $('road-note').textContent = roadText(shape, bumps);
  return fitting;
}

function driveRoad() {
  made = { shape: $('shape').value, bumps: Number($('bumps').value), steep: Number($('steep').value) };
  fit(layRoad(), $('road-note').textContent);
}

function drawOwn() {
  const chosen = Number($('spoke').value) - 1;
  $('length').value = String(spokes[chosen]);
  $('spoke-value').textContent = `${chosen + 1} of ${SPOKES}`;
  $('length-value').textContent = spokes[chosen].toFixed(2);
  drawBench(bench, rimThrough(spokes), spokes, chosen, colours());
  const own = trim(rimThrough(spokes));
  $('own-picture').innerHTML = thumbnail(own, roadFor(own), STRIP);
  return own;
}

function fitOwn() {
  made = { spokes };
  // The cart stays where it is in its turn while the wheel changes under it.
  const part = fitted ? distance / road().length : 0;
  fit(drawOwn(), OWN_NOTE, { part: part - Math.floor(part) });
  $('own-pass').textContent = passText(cut);
}

function roll(time) {
  const moved = last === null ? 0 : (Math.min(100, time - last) / 1000) * Number($('speed').value);
  if (held === null) distance += moved;
  angle += moved;
  last = time;
  draw();
  drawPair();
  frame = requestAnimationFrame(roll);
}

function setRolling(on) {
  cancelAnimationFrame(frame);
  last = null;
  frame = on ? requestAnimationFrame(roll) : 0;
  $('roll').textContent = on ? 'Stop' : 'Roll';
  $('mill').textContent = on ? 'Stop' : 'Turn';
}

for (const [value, { name }] of Object.entries(WHEELS)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = value;
  const shape = wheelOf(value);
  button.innerHTML = `${thumbnail(shape, roadFor(shape))}<span>${name}</span>`;
  button.addEventListener('click', () => choose(value));
  $('wheels').append(button);
}

for (const id of ['fitted', 'flat']) {
  $(id).addEventListener('input', () => {
    distance = 0;
    tell();
    draw();
    keepAddress();
  });
}
for (const id of ['roll', 'mill']) $(id).addEventListener('click', () => setRolling(!frame));
$('laps').addEventListener('input', () => {
  findPartner();
  keepAddress();
});
$('turn').addEventListener('input', () => {
  setRolling(false);
  const { value } = $('turn');
  angle = (Number(value) / 100) * TURN;
  drawPair();
  $('turn').value = value;
});
$('place').addEventListener('input', () => {
  setRolling(false);
  const { value } = $('place');
  distance = (Number(value) / 100) * road().length;
  draw();
  // The end of a turn looks like its start; leave the slider where it was put.
  $('place').value = value;
});

// Pull the road along by hand.
canvas.addEventListener('pointerdown', (event) => {
  if (event.button || held) return;
  canvas.setPointerCapture(event.pointerId);
  held = { id: event.pointerId, x: event.clientX };
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== held?.id) return;
  distance -= ((event.clientX - held.x) * SCENE.width) / canvas.getBoundingClientRect().width / scaleFor(wheel);
  held.x = event.clientX;
  draw();
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === held?.id) held = null;
  });
}
darkness?.addEventListener('change', () => {
  draw();
  drawPair();
  drawOwn();
});

for (const [value, { name }] of Object.entries(ROADS)) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = name;
  $('shape').append(option);
}
$('shape').value = 'zigzag';
for (const id of ['shape', 'bumps', 'steep']) $(id).addEventListener('input', driveRoad);
$('lay').addEventListener('click', driveRoad);
layRoad();

const penAt = (event) => {
  const box = $('bench').getBoundingClientRect();
  return onBench(((event.clientX - box.left) * BENCH.size) / box.width, ((event.clientY - box.top) * BENCH.size) / box.height);
};
function pull(event, from) {
  const to = penAt(event);
  spokes = drag(spokes, from ?? to, to);
  $('spoke').value = String((((Math.round((to.angle / TURN) * SPOKES) % SPOKES) + SPOKES) % SPOKES) + 1);
  pen = { id: event.pointerId, at: to };
  fitOwn();
}
$('bench').addEventListener('pointerdown', (event) => {
  if (event.button || pen) return;
  $('bench').setPointerCapture(event.pointerId);
  pull(event);
});
$('bench').addEventListener('pointermove', (event) => {
  if (event.pointerId === pen?.id) pull(event, pen.at);
});
for (const type of ['pointerup', 'pointercancel']) {
  $('bench').addEventListener(type, (event) => {
    if (event.pointerId !== pen?.id) return;
    pen = null;
    findPartner();
  });
}
$('spoke').addEventListener('input', drawOwn);
$('length').addEventListener('input', () => {
  spokes[Number($('spoke').value) - 1] = settle(Number($('length').value));
  fitOwn();
});
$('copy').addEventListener('click', () => {
  // A drawn wheel is on the bench already.
  if (!made.spokes) spokes = spokesOf(wheel);
  fitOwn();
});
$('fit').addEventListener('click', fitOwn);

// Something to start from that no maker of wheels would think of.
spokes = Array.from({ length: SPOKES }, (_, k) => settle(1 - 0.28 * Math.cos((k * TURN) / SPOKES) + 0.18 * Math.sin((2 * k * TURN) / SPOKES)));
drawOwn();

$('share').addEventListener('click', async () => {
  writeAddress();
  try {
    await navigator.clipboard.writeText(location.href);
    $('taken').textContent = 'Link copied.';
  } catch {
    $('taken').textContent = 'The browser would not copy it. The address of this page is the link.';
  }
});

// Put what the page's address names on the cart, or a square if it names nothing.
function openAddress() {
  const found = fromHash(location.hash) ?? { made: { wheel: 'square' }, flat: false, laps: 1 };
  $('flat').checked = found.flat;
  $('fitted').checked = !found.flat;
  $('laps').value = String(found.laps);
  if (found.made.wheel) {
    choose(found.made.wheel);
  } else if (found.made.shape) {
    for (const id of ['shape', 'bumps', 'steep']) $(id).value = String(found.made[id]);
    driveRoad();
  } else {
    spokes = found.made.spokes;
    distance = 0;
    fitOwn();
  }
}
addEventListener('hashchange', openAddress);
openAddress();
setRolling(!stillness?.matches);
