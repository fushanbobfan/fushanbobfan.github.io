import { fresh, snipAlong, canStart } from './paper.js';
import { SHAPES, SPOTS, DESIGNS, snip, simplify, refold } from './snips.js';
import { PACKET, PAPERS, drawPacket, drawSheet, fromPacket } from './draw.js';
import { scrapText, sheetText } from './readout.js';

const $ = (id) => document.getElementById(id);

// Draw at the screen's own resolution while keeping the drawing's coordinates.
const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
const surface = (canvas) => {
  canvas.width *= ratio;
  canvas.height *= ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
};
const packet = surface($('packet'));
const sheet = surface($('sheet'));

// Every state of the paper since it was folded; the last one is on the page.
let past = [];
let design = null;
let line = null;
let finger = null;
// Hand-made cuts that a design or a new sheet has just taken the place of.
let replaced = null;
// Shorter than this, in thousandths of the radius, a drag was meant as a click.
const SLIP = 12;
let planning = false;
const now = () => past.at(-1);
const arms = () => Number($('arms').value);

function draw() {
  const look = PAPERS[$('paper').value];
  const showScraps = $('scraps').checked;
  drawPacket(packet, now(), look, { showScraps, line, planned: planning ? planned() : null });
  drawSheet(sheet, now(), look, { showScraps });
}

function show() {
  draw();
  $('scrap-sentence').textContent = scrapText(now());
  $('sheet-sentence').textContent = sheetText(now());
  $('undo').disabled = past.length < 2 && !replaced;
}

function start(cuts) {
  past = [fresh(arms())];
  for (const path of cuts) past.push(snipAlong(now(), path));
  planning = false;
  line = null;
  show();
}

function make(path) {
  const next = snipAlong(now(), path);
  if (!next.scraps.length && !next.slit) {
    $('scrap-sentence').textContent = scrapText(next);
    draw();
    return;
  }
  past.push(next);
  replaced = null;
  design = null;
  $('design').value = '';
  show();
}

function openDesign(key) {
  design = key;
  start(DESIGNS[key].cuts.map((cut) => cut(arms())));
}

function putAside(worthKeeping) {
  if (worthKeeping && past.length > 1) replaced = { past, arms: arms() };
}

const planned = () => snip({
  spot: $('spot').value,
  shape: $('shape').value,
  at: Number($('at').value) / 100,
  size: Number($('size').value) * 10,
}, arms());

function option(value, label) {
  const el = document.createElement('option');
  el.value = value;
  el.textContent = label;
  return el;
}

function pointer(event) {
  const box = $('packet').getBoundingClientRect();
  return fromPacket({
    x: ((event.clientX - box.left) * PACKET.width) / box.width,
    y: ((event.clientY - box.top) * PACKET.height) / box.height,
  }, arms());
}

$('packet').addEventListener('pointerdown', (event) => {
  if (event.button || line) return;
  const at = pointer(event);
  if (!canStart(now(), at)) {
    $('scrap-sentence').textContent = 'Scissors cannot start in the middle of the paper. Begin outside it, or in a hole or slit you have already cut.';
    return;
  }
  $('packet').setPointerCapture(event.pointerId);
  planning = false;
  finger = event.pointerId;
  line = [at];
});
$('packet').addEventListener('pointermove', (event) => {
  if (!line || event.pointerId !== finger) return;
  line.push(pointer(event));
  draw();
});
$('packet').addEventListener('pointerup', (event) => {
  if (!line || event.pointerId !== finger) return;
  const path = simplify(line);
  const [first] = line;
  const reach = Math.max(...line.map((p) => Math.hypot(p.x - first.x, p.y - first.y)));
  line = null;
  if (path.length > 1 && reach > SLIP) make(path);
  else draw();
});
$('packet').addEventListener('pointercancel', (event) => {
  if (event.pointerId !== finger) return;
  line = null;
  draw();
});

for (const [key, { name }] of Object.entries(PAPERS)) $('paper').append(option(key, name));
for (const [key, { name }] of Object.entries(DESIGNS)) $('design').append(option(key, name));
for (const [key, name] of Object.entries(SPOTS)) $('spot').append(option(key, name));
for (const [key, { name }] of Object.entries(SHAPES)) $('shape').append(option(key, name));
$('paper').value = 'red';
$('spot').value = 'A';
$('shape').value = 'heart';

let folded = arms();
$('arms').addEventListener('input', () => {
  const before = folded;
  folded = arms();
  if (design) {
    openDesign(design);
    return;
  }
  // Keep hand-made cuts at the same share of the way between the folds.
  start(now().cuts.map((path) => refold(path, before, folded)));
});
$('design').addEventListener('input', () => {
  if (!$('design').value) return;
  putAside(!design);
  openDesign($('design').value);
});
$('undo').addEventListener('click', () => {
  line = null;
  if (replaced) {
    ({ past } = replaced);
    folded = replaced.arms;
    $('arms').value = String(folded);
    replaced = null;
  } else if (past.length > 1) {
    past.pop();
  }
  design = null;
  $('design').value = '';
  show();
});
$('fresh').addEventListener('click', () => {
  putAside(true);
  design = null;
  $('design').value = '';
  start([]);
});
for (const id of ['paper', 'scraps']) $(id).addEventListener('input', draw);
for (const id of ['spot', 'shape', 'at', 'size']) {
  $(id).addEventListener('input', () => {
    planning = true;
    $('at-value').textContent = `${$('at').value}%`;
    $('size-value').textContent = `${$('size').value}%`;
    draw();
  });
}
$('snip').addEventListener('click', () => {
  make(planned());
  planning = true;
  draw();
});

$('at-value').textContent = `${$('at').value}%`;
$('size-value').textContent = `${$('size').value}%`;
$('design').value = 'star';
openDesign('star');
