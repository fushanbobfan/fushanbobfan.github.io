import { WHEELS, wheelOf } from './wheel.js';
import { flatFor, roadFor } from './road.js';
import { TOUCH, deepestCut } from './clearance.js';
import { COLOURS, SCENE, drawScene, thumbnail } from './draw.js';
import { noteText, paceText, rideText } from './readout.js';

const $ = (id) => document.getElementById(id);
const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
const stillness = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

const canvas = $('scene');
const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
canvas.width = SCENE.width * ratio;
canvas.height = SCENE.height * ratio;
const scene = canvas.getContext('2d');
scene.scale(ratio, ratio);

let key = null;
let wheel;
let fitted;
let level;
let cut;
// How far the back axle has come, in radii of the round wheel.
let distance = 0;
let last = null;
let frame = 0;
let held = null;

const flat = () => $('flat').checked;
// The flat ride takes a moment to work out, so only when it is wanted.
const road = () => (flat() ? (level ??= flatFor(wheel)) : fitted);

function draw() {
  const ground = road();
  drawScene(scene, { wheel, road: ground, flat: flat(), distance, collides: cut }, COLOURS[darkness?.matches ? 'dark' : 'light']);
  const part = distance / ground.length;
  $('place').value = String((part - Math.floor(part)) * 100);
}

function tell() {
  const state = { flat: flat(), cut };
  $('ride').textContent = rideText(wheel, state);
  $('pace').textContent = paceText(wheel, state);
}

function choose(next) {
  key = next;
  wheel = wheelOf(key);
  fitted = roadFor(wheel);
  level = null;
  cut = deepestCut(wheel, fitted).depth > TOUCH;
  distance = 0;
  for (const button of $('wheels').children) button.setAttribute('aria-pressed', String(button.value === key));
  $('note').textContent = noteText(key);
  tell();
  draw();
}

function roll(time) {
  if (last !== null && held === null) distance += (Math.min(100, time - last) / 1000) * Number($('speed').value);
  last = time;
  draw();
  frame = requestAnimationFrame(roll);
}

function setRolling(on) {
  cancelAnimationFrame(frame);
  last = null;
  frame = on ? requestAnimationFrame(roll) : 0;
  $('roll').textContent = on ? 'Stop' : 'Roll';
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
  });
}
$('roll').addEventListener('click', () => setRolling(!frame));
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
  distance -= ((event.clientX - held.x) * SCENE.width) / canvas.getBoundingClientRect().width / SCENE.scale;
  held.x = event.clientX;
  draw();
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === held?.id) held = null;
  });
}
darkness?.addEventListener('change', draw);

choose('square');
setRolling(!stillness?.matches);
