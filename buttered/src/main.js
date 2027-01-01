import { landing, tip } from './fall.js';
import { SCENE, drawFall } from './draw.js';
import { edgeText, landingText } from './readout.js';
import { $, colours, film, surface, whenLooksChange } from './page.js';

const scene = surface($('scene'), SCENE);
// Long enough to see the slice come to rest.
const REST = 0.2;

let tipped = null;
let height = 0;
let spot = null;
let time = 0;
let stop = () => {};

const number = (id) => Number($(id).value);

function draw() {
  drawFall(scene, { tipped, height, time }, colours());
  $('moment').value = String(Math.round((1000 * time) / (spot.time + REST)));
  $('moment-value').textContent = `${Math.min(time, spot.time).toFixed(2)} s`;
}

// Read the sliders, and show where that slice ends.
function set() {
  stop();
  const size = number('size') / 100;
  // A slice cannot hang out further than its own end.
  $('out').max = String(Math.round(number('size') * 4) / 10);
  const out = number('out') / 100;
  const speed = number('speed') / 100;
  const rub = number('rub') / 100;
  height = number('height') / 100;
  tipped = tip({ size, out, speed, rub });
  spot = landing(tipped, height);
  time = spot.time + REST;
  $('height-value').textContent = `${number('height')} cm`;
  $('out-value').textContent = `${number('out').toFixed(1)} cm`;
  $('speed-value').textContent = speed ? `${number('speed')} cm/s` : 'none, just let go';
  $('size-value').textContent = `${number('size')} cm`;
  $('rub-value').textContent = rub.toFixed(2);
  $('landed').textContent = landingText(spot);
  $('edge').textContent = edgeText(tipped, spot);
  draw();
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
whenLooksChange(draw);
set();
