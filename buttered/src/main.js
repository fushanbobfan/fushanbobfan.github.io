import { landing, tip } from './fall.js';
import { SCENE, drawFall } from './draw.js';
import { AXES, chart, saved } from './map.js';
import { MANY, breakfasts, rowFor, shares } from './breakfasts.js';
import { TABLE, drawTable } from './table.js';
import { MAP, drawMap, offMap } from './chart.js';
import { edgeText, landingText, savedText, tableText } from './readout.js';
import { $, colours, drag, film, surface, whenLooksChange } from './page.js';

const scene = surface($('scene'), SCENE);
const map = surface($('map'), MAP);
const table = surface($('table'), TABLE);
// Long enough to see the slice come to rest.
const REST = 0.2;

let slice = null;
let tipped = null;
let height = 0;
let spot = null;
let time = 0;
let stop = () => {};
let axis = 'out';
// The map that was worked out last, and the slice it is for.
let cells = null;
let made = '';
// The same for the breakfasts.
let seed = 1;
let sides = null;
let curve = null;
let served = '';

const number = (id) => Number($(id).value);

function draw() {
  drawFall(scene, { tipped, height, time }, colours());
  $('moment').value = String(Math.round((1000 * time) / (spot.time + REST)));
  $('moment-value').textContent = `${Math.min(time, spot.time).toFixed(2)} s`;
}

function showMap() {
  const key = JSON.stringify({ axis, ...slice, [axis]: 0 });
  if (key !== made) cells = chart(axis, slice);
  made = key;
  drawMap(map, { axis, slice, height, cells }, colours());
  $('saved').textContent = savedText(axis, saved(axis, slice, height), AXES[axis](slice), height);
  for (const button of $('axes').children) button.setAttribute('aria-pressed', String(button.value === axis));
}

function showTable() {
  const setting = { size: slice.size, hardest: number('hardest') / 100, seed };
  const key = JSON.stringify(setting);
  if (key !== served) {
    sides = breakfasts(setting);
    curve = shares(sides);
  }
  served = key;
  const row = rowFor(height);
  drawTable(table, { sides, curve, row, height }, colours());
  $('hardest-value').textContent = setting.hardest ? `${number('hardest')} cm/s` : 'no push at all';
  $('tally').textContent = tableText(sides.filter((side) => side[row]).length, MANY, height);
}

// Read the sliders, and show where that slice ends.
function set() {
  stop();
  const size = number('size') / 100;
  // A slice cannot hang out further than its own end.
  $('out').max = String(Math.round(number('size') * 40) / 100);
  const out = number('out') / 100;
  const speed = number('speed') / 100;
  const rub = number('rub') / 100;
  height = number('height') / 100;
  slice = { size, out, speed, rub };
  tipped = tip(slice);
  spot = landing(tipped, height);
  time = spot.time + REST;
  $('height-value').textContent = `${number('height')} cm`;
  $('out-value').textContent = `${number('out').toFixed(2)} cm`;
  $('speed-value').textContent = speed ? `${number('speed')} cm/s` : 'none, just let go';
  $('size-value').textContent = `${number('size').toFixed(1)} cm`;
  $('rub-value').textContent = rub.toFixed(2);
  $('landed').textContent = landingText(spot);
  $('edge').textContent = edgeText(tipped, spot);
  draw();
  showMap();
  showTable();
}

for (const id of ['height', 'out', 'speed', 'size', 'rub']) $(id).addEventListener('input', set);

$('drop').addEventListener('click', () => {
  stop();
  const pace = $('slow').checked ? 0.15 : 1;
  stop = film((seconds) => {
    time = Math.min(seconds * pace, spot.time + REST);
    draw();
    return time < spot.time + REST;
  });
});
$('moment').addEventListener('input', () => {
  stop();
  time = (number('moment') / 1000) * (spot.time + REST);
  draw();
});

for (const [value, words] of [['out', 'Overhang'], ['speed', 'Push'], ['size', 'Length']]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = value;
  button.textContent = words;
  button.addEventListener('click', () => {
    axis = value;
    showMap();
  });
  $('axes').append(button);
}
function pick([x, y]) {
  const spot = offMap(axis, slice, x, y);
  $(axis).value = String(spot.value * 100);
  $('height').value = String(Math.max(Number($('height').min), Math.round(spot.height * 100)));
  set();
}
drag($('map'), MAP, (spot) => {
  pick(spot);
  return pick;
});
$('hardest').addEventListener('input', showTable);
$('again').addEventListener('click', () => {
  seed += 1;
  showTable();
});
whenLooksChange(() => {
  draw();
  showMap();
  showTable();
});
set();
