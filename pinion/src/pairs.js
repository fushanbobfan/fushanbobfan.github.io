import { again, huntText } from './hunt.js';
import { WEAR, drawWear } from './wear.js';
import { $, colours, film, surface, whenLooksChange } from './page.js';

const LASTS = 8; // seconds for all pairs

const view = surface($('wear'), WEAR);
let [a, b] = [0, 0];
let gone = 0;
let stop = null;

function draw() {
  drawWear(view, { a, b, gone }, colours());
  $('gone').value = String(gone);
  const turns = gone / a;
  $('gone-value').textContent = `${Number.isInteger(turns) ? turns : turns.toFixed(1)} of ${again(a, b) / a}`;
}

function halt() {
  stop?.();
  stop = null;
  $('run').textContent = 'Run from the start';
}

function set() {
  halt();
  [a, b] = [Number($('a').value), Number($('b').value)];
  gone = again(a, b);
  $('gone').max = String(gone);
  $('a-value').textContent = `${a}`;
  $('b-value').textContent = `${b}`;
  const { first, second } = huntText(a, b);
  $('strikes').textContent = first;
  $('blows').textContent = second;
  draw();
}

for (const id of ['a', 'b']) $(id).addEventListener('input', set);
$('gone').addEventListener('input', () => {
  halt();
  gone = Number($('gone').value);
  draw();
});
$('run').addEventListener('click', () => {
  if (stop) {
    halt();
    return;
  }
  const all = again(a, b);
  stop = film((seconds) => {
    gone = Math.min(all, Math.floor((all * seconds) / LASTS));
    draw();
    if (gone < all) return true;
    halt();
    return false;
  });
  $('run').textContent = 'Stop';
});
whenLooksChange(draw);
set();
