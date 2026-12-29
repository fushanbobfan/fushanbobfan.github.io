import { PLACE, RISE, eyeAt } from './optics.js';
import { INKS, PEN, PICTURES } from './shapes.js';
import { COLOURS, DENSE, PAD, SHEET, drawPad, drawPath, drawRing, drawSheet, fromPad } from './draw.js';
import { CLOSE, WHOLE, looking, render } from './view.js';
import { pathText, placeText, stretchText } from './readout.js';

const $ = (id) => document.getElementById(id);
const darkness = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
const colours = () => COLOURS[darkness?.matches ? 'dark' : 'light'];

const pad = $('pad').getContext('2d');
const view = $('view').getContext('2d');
const above = $('sheet').getContext('2d');

// The sheet that the view looks things up in, and a small canvas for quick views.
const paper = document.createElement('canvas');
paper.width = (SHEET.right - SHEET.left) * DENSE;
paper.height = Math.round((SHEET.far - SHEET.near) * DENSE);
const paperCtx = paper.getContext('2d', { willReadFrequently: true });
const small = document.createElement('canvas');
small.width = $('view').width / 2;
small.height = $('view').height / 2;
const smallCtx = small.getContext('2d');

let shapes = [...PICTURES.cat.shapes];
let kept = shapes.length;
let ink = 'ink';
let viewer = { ...PLACE };
let radius = 3.3;
let close = false;
let ring = [0.33, 0.55 * RISE];
let sheet = null;

// What has to be done again before the next picture.
let bent = true;
let frame = 0;
let settling = 0;

function look(ctx, samples) {
  const { width, height } = ctx.canvas;
  const image = ctx.createImageData(width, height);
  render(image, looking(eyeAt(viewer), close ? CLOSE : WHOLE, width, height), radius, sheet, colours(), samples);
  ctx.putImageData(image, 0, 0);
}

function draw() {
  frame = 0;
  drawPad(pad, shapes);
  drawRing(pad, ring, colours());
  if (bent) {
    drawSheet(paperCtx, shapes, radius);
    sheet = { data: paperCtx.getImageData(0, 0, paper.width, paper.height).data, width: paper.width, height: paper.height, dense: DENSE, left: SHEET.left, far: SHEET.far };
    bent = false;
  }
  above.drawImage(paper, 0, 0);
  drawPath(above, ring, radius, colours());
  // A quick look while things move, and a careful one once they rest.
  look(smallCtx, 1);
  view.drawImage(small, 0, 0, $('view').width, $('view').height);
  clearTimeout(settling);
  settling = setTimeout(() => look(view, close ? 2 : 3), 160);
}

function change(sheetToo = false) {
  bent ||= sheetToo;
  frame ||= requestAnimationFrame(draw);
}

function tell() {
  for (const [id, value] of Object.entries(viewer)) $(id).value = String(value);
  const { turn, far, high } = viewer;
  $('turn-value').textContent = turn ? `${Math.abs(turn)}° to the ${turn > 0 ? 'right' : 'left'}` : 'in front';
  $('far-value').textContent = `${far} cm`;
  $('high-value').textContent = `${high} cm`;
  $('wide-value').textContent = `${(2 * radius).toFixed(1)} cm across`;
  $('across-value').textContent = `${Math.round(ring[0] * 100)}%`;
  $('up-value').textContent = `${Math.round((ring[1] / RISE) * 100)}%`;
  $('where').textContent = placeText(viewer, radius);
  $('stretch').textContent = stretchText(radius);
  $('path').textContent = pathText(ring, radius);
  $('undo').disabled = shapes.length <= kept;
}

function press(group, chosen) {
  for (const button of group.children) button.setAttribute('aria-pressed', String(button === chosen));
}

function button(group, chosen, act, dress) {
  const made = document.createElement('button');
  made.type = 'button';
  dress(made);
  made.addEventListener('click', () => {
    press(group, made);
    act();
  });
  group.append(made);
  made.setAttribute('aria-pressed', String(chosen));
}

for (const [key, picture] of Object.entries(PICTURES)) {
  button($('pictures'), key === 'cat', () => {
    shapes = [...picture.shapes];
    kept = shapes.length;
    tell();
    change(true);
  }, (made) => { made.textContent = picture.name; });
}
for (const [key, colour] of Object.entries(INKS)) {
  button($('inks'), key === ink, () => { ink = key; }, (made) => {
    made.className = 'ink';
    made.style.background = colour;
    made.setAttribute('aria-label', key === 'ink' ? 'black' : key);
  });
}

for (const id of ['turn', 'far', 'high']) {
  $(id).addEventListener('input', () => {
    viewer[id] = Number($(id).value);
    tell();
    change();
  });
}
$('wide').addEventListener('input', () => {
  radius = Number($('wide').value) / 2;
  tell();
  change(true);
});
$('across').addEventListener('input', () => {
  ring[0] = Number($('across').value) / 100;
  tell();
  change();
});
$('up').addEventListener('input', () => {
  ring[1] = (Number($('up').value) / 100) * RISE;
  tell();
  change();
});
$('place').addEventListener('click', () => {
  viewer = { ...PLACE };
  tell();
  change();
});
$('closer').addEventListener('click', () => {
  close = !close;
  $('closer').setAttribute('aria-pressed', String(close));
  change();
});
$('undo').addEventListener('click', () => {
  if (shapes.length > kept) shapes.pop();
  tell();
  change(true);
});

const clamp = (value, least, most) => Math.min(most, Math.max(least, value));

// Drawing on the picture.
let stroke = null;
const spot = (event) => {
  const box = $('pad').getBoundingClientRect();
  const [u, v] = fromPad(((event.clientX - box.left) * PAD.width) / box.width, ((event.clientY - box.top) * PAD.height) / box.height);
  return [clamp(u, PEN / 2, 1 - PEN / 2), clamp(v, PEN / 2, RISE - PEN / 2)];
};
$('pad').addEventListener('pointerdown', (event) => {
  if (event.button || stroke) return;
  $('pad').setPointerCapture(event.pointerId);
  stroke = { id: event.pointerId, shape: { points: [spot(event)], colour: INKS[ink], width: PEN } };
  shapes.push(stroke.shape);
  tell();
  change(true);
});
$('pad').addEventListener('pointermove', (event) => {
  if (event.pointerId !== stroke?.id) return;
  const { points } = stroke.shape;
  const next = spot(event);
  const last = points[points.length - 1];
  if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 0.012) return;
  points.push(next);
  change(true);
});

// Walking round by dragging the view.
let walk = null;
$('view').addEventListener('pointerdown', (event) => {
  if (event.button || walk) return;
  $('view').setPointerCapture(event.pointerId);
  walk = { id: event.pointerId, x: event.clientX, y: event.clientY, from: { ...viewer } };
});
$('view').addEventListener('pointermove', (event) => {
  if (event.pointerId !== walk?.id) return;
  const { width } = $('view').getBoundingClientRect();
  viewer.turn = clamp(Math.round(walk.from.turn - ((event.clientX - walk.x) / width) * 90), -90, 90);
  viewer.high = clamp(Math.round(walk.from.high + ((event.clientY - walk.y) / width) * 60), 20, 70);
  tell();
  change();
});
for (const type of ['pointerup', 'pointercancel']) {
  $('pad').addEventListener(type, (event) => {
    if (event.pointerId === stroke?.id) stroke = null;
  });
  $('view').addEventListener(type, (event) => {
    if (event.pointerId === walk?.id) walk = null;
  });
}

darkness?.addEventListener('change', () => change());
tell();
draw();
