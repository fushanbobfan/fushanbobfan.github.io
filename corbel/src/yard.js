// The second picture: bricks piled any way at all.
import { YARD, drawFall, drawPile, pileAt } from './draw.js';
import { MOST, PILES, furthest, heights, land, rowNear, shift, spare } from './pile.js';
import { THICK } from './fall.js';
import { carry } from './balance.js';
import { loadText, pileText, searchText } from './readout.js';
import { attempt, searchFrom, spent } from './search.js';
import { fromHash, toHash } from './link.js';
import { $, at, collapse, colours, print, surface, whenLooksChange } from './page.js';

const canvas = $('yard');
const scene = surface(canvas);

let bricks = [];
let chosen = 0;
let weighed;
// The last pile that stood, to go back to.
let stood = PILES.two.bricks;
let world = null;
let held = null;
// A search under way.
let search = null;
let frame = 0;

function draw() {
  if (world) drawFall(scene, world.bodies, chosen, colours(), YARD, bricks.map(({ row }) => row));
  else drawPile(scene, { bricks, ...weighed, chosen, lifted: held?.lifted, print: print(canvas) }, colours());
}

function tell() {
  $('pick').max = String(Math.max(1, bricks.length));
  $('pick').value = String(chosen + 1);
  $('pick-value').textContent = bricks.length ? `${chosen + 1} of ${bricks.length}` : 'none';
  if (bricks.length) {
    $('slide').value = (bricks[chosen].x * 100).toFixed(1);
    $('slide-value').textContent = bricks[chosen].x.toFixed(3).replace('-', '−');
    $('slide').setAttribute('aria-valuetext', `${$('slide-value').textContent} brick lengths`);
  }
  $('pile').textContent = world ? 'Down it came.' : pileText(bricks.length, furthest(bricks), weighed.stands);
  $('load').textContent = world || !weighed.stands || !bricks.length ? '' : loadText(chosen, bricks[chosen].row, weighed.pushes);
}

// Weigh the pile. While a brick is in the hand the rest waits; otherwise it may fall.
function weigh() {
  world?.stop();
  world = null;
  $('tries').textContent = '';
  weighed = bricks.length ? carry(bricks) : { pushes: [], lacks: [], stands: true };
  if (!held) {
    if (weighed.stands) stood = bricks.map((brick) => ({ ...brick }));
    else world = collapse(heights(bricks), draw);
  }
  tell();
  draw();
}

function start(pile) {
  held = null;
  bricks = pile.map((brick) => ({ ...brick }));
  chosen = bricks.length - 1;
  weigh();
}

// Leave the best pile found on the table.
function endSearch() {
  if (!search) return;
  cancelAnimationFrame(frame);
  const said = searchText(search);
  bricks = search.best;
  chosen = bricks.length - 1;
  search = null;
  $('search').textContent = 'Search for a longer reach';
  weigh();
  $('tries').textContent = said;
}

// How long to search between two pictures, in milliseconds.
const SHIFT = 11;

function lookOn() {
  const until = performance.now() + SHIFT;
  let better = false;
  while (performance.now() < until && !spent(search)) better = attempt(search) || better;
  $('tries').textContent = searchText(search);
  if (better) {
    bricks = search.best;
    weighed = carry(bricks);
    draw();
  }
  if (spent(search)) endSearch();
  else frame = requestAnimationFrame(lookOn);
}

function beginSearch() {
  held = null;
  if (world) start(stood);
  search = bricks.length > 1 ? searchFrom(bricks) : null;
  if (!search) {
    weigh();
    $('load').textContent = bricks.length > 1 ? 'The search can only start from a pile that stands.' : 'The search needs two bricks or more.';
    return;
  }
  chosen = -1;
  $('search').textContent = 'Stop searching';
  $('pile').textContent = 'Shuffling bricks, and keeping the pile that reaches furthest.';
  $('load').textContent = '';
  frame = requestAnimationFrame(lookOn);
}

const others = () => bricks.filter((_, i) => i !== chosen);

// Put the chosen brick where it would land from there.
function move(x, row) {
  bricks[chosen] = land(others(), x, row) ?? bricks[chosen];
}

for (const [value, { name }] of Object.entries(PILES)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = value;
  button.textContent = name;
  button.addEventListener('click', () => {
    endSearch();
    start(PILES[value].bricks);
  });
  $('piles').append(button);
}

$('search').addEventListener('click', () => (search ? endSearch() : beginSearch()));

// A control stops a search and does no more, and it takes a brick out of the hand.
const control = (id, type, act) => $(id).addEventListener(type, () => {
  if (search) {
    endSearch();
    return;
  }
  const taken = held;
  held = null;
  act();
  if (taken && !world) weigh();
});
control('pick', 'input', () => {
  chosen = Math.min(Number($('pick').value), bricks.length) - 1;
  if (chosen < 0) chosen = 0;
  tell();
  draw();
});
control('slide', 'input', () => {
  if (!bricks.length) return;
  move(Number($('slide').value) / 100, bricks[chosen].row);
  weigh();
});
for (const [id, way] of [['raise', 1], ['lower', -1]]) {
  control(id, 'click', () => {
    if (!bricks.length) return;
    bricks[chosen] = shift(others(), bricks[chosen], way) ?? bricks[chosen];
    weigh();
  });
}
control('add', 'click', () => {
  if (world) bricks = stood.map((brick) => ({ ...brick }));
  const spot = bricks.length < MOST ? spare(bricks) : null;
  if (!spot) {
    weigh();
    $('load').textContent = bricks.length < MOST ? 'There is no safe place left for another brick.' : `${MOST} bricks are all there are.`;
    return;
  }
  bricks.push(spot);
  chosen = bricks.length - 1;
  weigh();
});
control('remove', 'click', () => {
  if (!bricks.length) return;
  bricks.splice(chosen, 1);
  chosen = Math.max(0, Math.min(chosen, bricks.length - 1));
  weigh();
});
control('rebuild', 'click', () => {
  bricks = stood.map((brick) => ({ ...brick }));
  chosen = Math.max(0, Math.min(chosen, bricks.length - 1));
  weigh();
});

// A finger on a brick moves the brick, and anywhere else it scrolls the page.
canvas.addEventListener('touchstart', (event) => {
  const [px, py] = at(canvas, event.touches[0]);
  if (!world && pileAt(bricks, px, py) >= 0) event.preventDefault();
}, { passive: false });
canvas.addEventListener('pointerdown', (event) => {
  if (event.button || held || world) return;
  endSearch();
  const [px, py] = at(canvas, event);
  const found = pileAt(bricks, px, py);
  if (found < 0) return;
  canvas.setPointerCapture(event.pointerId);
  chosen = found;
  const { x, row } = bricks[found];
  held = { id: event.pointerId, from: bricks[found], dx: x - YARD.x(px), dy: (row + 0.5) * THICK - YARD.y(py), lifted: null };
  tell();
  draw();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== held?.id) return;
  const [px, py] = at(canvas, event);
  held.lifted = { x: YARD.x(px) + held.dx, y: YARD.y(py) + held.dy };
  move(held.lifted.x, rowNear(held.lifted.y));
  weigh();
});
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId !== held?.id) return;
    // A drag the browser takes away was never finished.
    if (type === 'pointercancel') bricks[chosen] = held.from;
    held = null;
    weigh();
  });
}
whenLooksChange(draw);

$('copy').addEventListener('click', async () => {
  endSearch();
  // A pile that is down is linked to as it last stood.
  const pile = world ? stood : bricks;
  if (!pile.length) {
    $('taken').textContent = 'There is no pile to link to.';
    return;
  }
  history.replaceState(null, '', toHash(pile));
  try {
    await navigator.clipboard.writeText(location.href);
    $('taken').textContent = world ? 'Link copied, to the last pile that stood.' : 'Link copied.';
  } catch {
    $('taken').textContent = 'The browser would not copy it. The address of this page is the link.';
  }
});

function openAddress() {
  const pile = fromHash(location.hash);
  if (pile) canvas.scrollIntoView?.();
  endSearch();
  start(pile ?? PILES.two.bricks);
}
addEventListener('hashchange', openAddress);
openAddress();
