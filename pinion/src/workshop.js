import { blank } from './cut.js';
import { CUTTER, cutText, drawCutter } from './cutter.js';
import { $, colours, film, surface, whenLooksChange } from './page.js';

const PACE = 2; // teeth in a second

const view = surface($('cutter'), CUTTER);
let wheel = null;
let done = 0;
let stop = null;

function draw() {
  drawCutter(view, { wheel, done }, colours());
  $('done').value = String((100 * done) / wheel.teeth);
  $('done-value').textContent = `${Math.floor(done + 1e-9)} of ${wheel.teeth} teeth`;
}

function halt() {
  stop?.();
  stop = null;
  $('cut').textContent = 'Cut a wheel';
}

function set() {
  halt();
  wheel = blank(Number($('cut-teeth').value));
  done = wheel.teeth;
  $('cut-teeth-value').textContent = `${wheel.teeth}`;
  $('carved').textContent = cutText(wheel);
  draw();
}

$('cut-teeth').addEventListener('input', set);
$('done').addEventListener('input', () => {
  halt();
  done = (Number($('done').value) / 100) * wheel.teeth;
  draw();
});
$('cut').addEventListener('click', () => {
  if (stop) {
    halt();
    return;
  }
  const from = done < wheel.teeth ? done : 0;
  stop = film((seconds) => {
    done = Math.min(wheel.teeth, from + seconds * PACE);
    draw();
    if (done < wheel.teeth) return true;
    halt();
    return false;
  });
  $('cut').textContent = 'Stop';
});
whenLooksChange(draw);
set();
