import { PLACE, RISE } from './optics.js';
import { INKS, PEN, PICTURES } from './shapes.js';
import { DENSE, PAD, SHEET, drawPad, drawPath, drawRing, drawSheet, fromPad } from './draw.js';
import { CLOSE, WHOLE } from './view.js';
import { pathText, placeText, stretchText } from './readout.js';
import { $, clamp, colours, darkness, mark, onlooker, say, walkable, wayText } from './page.js';
import { layOut, lying } from './floor.js';
import { lyingPage, mirrorPage } from './print.js';

const pad = $('pad').getContext('2d');
const above = $('sheet').getContext('2d');

// The sheet that the view looks things up in.
const paper = document.createElement('canvas');
paper.width = (SHEET.right - SHEET.left) * DENSE;
paper.height = Math.round((SHEET.far - SHEET.near) * DENSE);
const paperCtx = paper.getContext('2d', { willReadFrequently: true });

let shapes = [...PICTURES.cat.shapes];
let kept = shapes.length;
let ink = 'ink';
const viewer = { ...PLACE };
let radius = 3.3;
let close = false;
let ring = [0.33, 0.55 * RISE];
let sheet = null;

// What has to be done again before the next picture.
let bent = true;
let frame = 0;
// The stroke being drawn.
let stroke = null;

const walking = walkable($('view'), viewer, [20, 70], () => {
  tell();
  change();
});
const show = onlooker($('view'), () => ({
  viewer, frame: close ? CLOSE : WHOLE, radius, sheet, samples: close ? 2 : 3, busy: Boolean(stroke) || walking(),
}));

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
  show();
}

function change(sheetToo = false) {
  bent ||= sheetToo;
  frame ||= requestAnimationFrame(draw);
}

function tell() {
  for (const [id, value] of Object.entries(viewer)) $(id).value = String(value);
  const { turn, far, high } = viewer;
  mark('turn', wayText(turn));
  mark('far', `${far} cm`);
  mark('high', `${high} cm`);
  mark('wide', `${(2 * radius).toFixed(1)} cm across`);
  mark('across', `${Math.round(ring[0] * 100)}%`);
  mark('up', `${Math.round((ring[1] / RISE) * 100)}%`);
  say('where', placeText(viewer, radius));
  say('stretch', stretchText(radius));
  say('path', pathText(ring, radius));
  // Not `disabled`, which would throw the focus away.
  $('undo').setAttribute('aria-disabled', String(shapes.length <= kept));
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
    stroke = null;
    shapes = [...picture.shapes];
    kept = shapes.length;
    tell();
    change(true);
    layOut(shapes);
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
  Object.assign(viewer, PLACE);
  tell();
  change();
});
$('closer').addEventListener('click', () => {
  close = !close;
  $('closer').setAttribute('aria-pressed', String(close));
  change();
});
$('undo').addEventListener('click', () => {
  stroke = null;
  if (shapes.length > kept) shapes.pop();
  tell();
  change(true);
  layOut(shapes);
});

// Drawing on the picture.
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
  // One event may stand for several the browser has put together.
  const all = event.getCoalescedEvents?.() ?? [];
  for (const each of all.length ? all : [event]) {
    const next = spot(each);
    const last = points[points.length - 1];
    if (Math.hypot(next[0] - last[0], next[1] - last[1]) >= 0.012) points.push(next);
  }
  change(true);
});

for (const type of ['pointerup', 'pointercancel']) {
  $('pad').addEventListener(type, (event) => {
    if (event.pointerId !== stroke?.id) return;
    stroke = null;
    layOut(shapes);
    change();
  });
}

// The drawings as pages, made when they are asked for.
const PAGES = {
  mirror: () => mirrorPage(shapes, radius),
  lying: () => lyingPage(shapes, lying().high, lying().cut),
};
const root = document.documentElement;
for (const [name, make] of Object.entries(PAGES)) {
  $(`print-${name}`).addEventListener('click', () => {
    $('page').innerHTML = make();
    root.classList.add('drawing');
    print();
  });
  $(`save-${name}`).addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([make()], { type: 'image/svg+xml' }));
    link.download = `askance-${name}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}
addEventListener('afterprint', () => root.classList.remove('drawing'));

darkness?.addEventListener('change', () => change());
tell();
draw();
layOut(shapes);
