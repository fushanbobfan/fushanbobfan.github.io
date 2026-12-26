import { wedgeAngle, R } from './sheet.js';
import { fresh, snipAlong, canStart } from './paper.js';
import { SHAPES, SPOTS, DESIGNS, snip, simplify } from './snips.js';
import { PACKET, PAPERS, drawPacket, drawSheet, drawFan, fromPacket } from './draw.js';
import { toHash, fromHash, settle } from './link.js';
import { sheetSvg, patternSvg, steps } from './pattern.js';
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
let planning = false;
// Where the pointer rests on the packet, and how the opening is getting on.
let spot = null;
let opening = 0;
const OPENING = 3200;
const now = () => past.at(-1);
const arms = () => Number($('arms').value);

function draw() {
  const look = PAPERS[$('paper').value];
  const showScraps = $('scraps').checked;
  const plan = planning ? planned() : null;
  const share = Number($('open').value) / 100;
  drawPacket(packet, now(), look, { showScraps, line, planned: plan });
  if (share < 1) drawFan(sheet, now(), look, share);
  else drawSheet(sheet, now(), look, { showScraps, line: line ?? plan, spot: line ? null : spot });
  $('open').setAttribute('aria-valuetext', share < 1 ? `${$('open').value}% open` : 'open flat');
}

function show() {
  draw();
  $('scrap-sentence').textContent = scrapText(now());
  $('sheet-sentence').textContent = sheetText(now());
  $('undo').disabled = past.length < 2;
  $('pattern').innerHTML = patternSvg(now());
  $('steps').replaceChildren(...steps(arms()).map((text) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  $('taken').textContent = '';
  keepAddress();
}

function keepAddress() {
  history.replaceState(null, '', toHash({ arms: arms(), paper: $('paper').value, design, cuts: now().cuts }));
}

function stopOpening() {
  cancelAnimationFrame(opening);
  opening = 0;
}

function lieFlat() {
  stopOpening();
  $('open').value = '100';
}

function unfold() {
  stopOpening();
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    lieFlat();
    draw();
    return;
  }
  let began = null;
  const frame = (time) => {
    began ??= time;
    const t = Math.min(1, (time - began) / OPENING);
    // Slow at both ends.
    $('open').value = String(100 * t * t * (3 - 2 * t));
    draw();
    opening = t < 1 ? requestAnimationFrame(frame) : 0;
  };
  opening = requestAnimationFrame(frame);
}

function start(cuts) {
  past = [fresh(arms())];
  for (const path of cuts) past.push(snipAlong(now(), path));
  planning = false;
  show();
}

function make(path) {
  lieFlat();
  past.push(snipAlong(now(), settle(path)));
  design = null;
  $('design').value = '';
  show();
}

function openDesign(key) {
  design = key;
  start(DESIGNS[key].cuts.map((cut) => cut(arms())));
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
  spot = null;
  lieFlat();
  line = [at];
});
$('packet').addEventListener('pointermove', (event) => {
  const at = pointer(event);
  if (line) {
    line.push(at);
  } else {
    const turn = Math.atan2(at.y, at.x);
    const onWedge = Math.hypot(at.x, at.y) <= R && turn >= 0 && turn <= wedgeAngle(arms());
    if (!onWedge && !spot) return;
    spot = onWedge ? at : null;
  }
  draw();
});
$('packet').addEventListener('pointerleave', () => {
  spot = null;
  draw();
});
$('packet').addEventListener('pointerup', () => {
  if (!line) return;
  const path = simplify(line);
  line = null;
  if (path.length > 1) make(path);
  else draw();
});
$('packet').addEventListener('pointercancel', () => {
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
  const squeeze = wedgeAngle(arms()) / wedgeAngle(folded);
  folded = arms();
  if (design) {
    openDesign(design);
    return;
  }
  // Keep hand-made cuts at the same share of the way between the folds.
  start(now().cuts.map((path) => settle(path.map(({ x, y }) => {
    const [r, turn] = [Math.hypot(x, y), Math.atan2(y, x) * squeeze];
    return { x: r * Math.cos(turn), y: r * Math.sin(turn) };
  }))));
});
$('design').addEventListener('input', () => {
  if ($('design').value) openDesign($('design').value);
});
$('undo').addEventListener('click', () => {
  if (past.length < 2) return;
  past.pop();
  design = null;
  $('design').value = '';
  show();
});
$('fresh').addEventListener('click', () => {
  design = null;
  $('design').value = '';
  start([]);
});
$('open').addEventListener('input', () => {
  stopOpening();
  draw();
});
$('unfold').addEventListener('click', unfold);
$('scraps').addEventListener('input', draw);
$('paper').addEventListener('input', () => {
  draw();
  keepAddress();
});

$('save').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([sheetSvg(now(), PAPERS[$('paper').value].paper)], { type: 'image/svg+xml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'snowflake.svg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('print').addEventListener('click', () => globalThis.print());
$('share').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $('taken').textContent = 'Link copied.';
  } catch {
    $('taken').textContent = 'The browser would not copy it. The address of this page is the link.';
  }
});
for (const id of ['spot', 'shape', 'at', 'size']) {
  $(id).addEventListener('input', () => {
    planning = true;
    lieFlat();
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

// Put the sheet in the page's address on the table, or a snow star if there is none.
function openAddress() {
  const found = fromHash(location.hash) ?? { arms: 6, paper: 'red', design: 'star', cuts: [] };
  $('arms').value = String(found.arms);
  folded = found.arms;
  $('paper').value = found.paper;
  $('design').value = found.design ?? '';
  design = found.design;
  lieFlat();
  if (design) openDesign(design);
  else start(found.cuts);
}
addEventListener('hashchange', openAddress);
openAddress();
