import { TUNINGS, NAMES, chord, pureChord, stacked } from './tuning.js';
import { drawDial, drawWheel, pickWheel, SIZE } from './wheel.js';
import { TUNING_NOTES, stackText, chordText, chordRows } from './readout.js';
import { sound, silence } from './sound.js';

const $ = (id) => document.getElementById(id);
const NOTE = 0.55;

// Draw at the screen's own resolution while keeping the drawing's coordinates.
const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
const surface = (canvas) => {
  canvas.width *= ratio;
  canvas.height *= ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
};
const dial = surface($('dial'));
const wheel = surface($('wheel'));

let climbing = 0;
const narrow = () => TUNINGS[$('tuning').value].narrow;
const root = () => Number($('root').value);

function option(value, label) {
  const el = document.createElement('option');
  el.value = String(value);
  el.textContent = label;
  return el;
}

function showStack() {
  const count = Number($('stack').value);
  drawDial(dial, count);
  $('stack-value').textContent = String(count);
  $('stack-sentence').textContent = stackText(count);
}

function showChord() {
  drawWheel(wheel, narrow(), root());
  $('chord-sentence').textContent = chordText(narrow(), root());
}

function showTuning() {
  $('tuning-note').textContent = TUNING_NOTES[$('tuning').value];
  $('chords').replaceChildren(...chordRows(narrow()).map((cells) => {
    const row = document.createElement('tr');
    row.append(...cells.map((cell, i) => {
      const el = document.createElement(i ? 'td' : 'th');
      if (!i) el.scope = 'row';
      el.textContent = cell;
      return el;
    }));
    return row;
  }));
  showChord();
}

function stopClimb() {
  $('stack-sentence').setAttribute('aria-live', 'polite');
  clearTimeout(climbing);
  climbing = 0;
}

// The first C beside the C that twelve fifths arrive at.
function playBoth() {
  stopClimb();
  $('stack').value = '12';
  showStack();
  sound([0, stacked(12)], 4);
}

function climb(count) {
  if (count < 12) {
    // Twelve announcements in seven seconds would pile up in a screen reader.
    $('stack-sentence').setAttribute('aria-live', 'off');
    $('stack').value = String(count);
    showStack();
    sound([stacked(count)], NOTE);
    climbing = setTimeout(climb, NOTE * 1000, count + 1);
  } else {
    playBoth();
  }
}

function play(pure) {
  stopClimb();
  const [low, third, fifth] = (pure ? pureChord : chord)(narrow(), root());
  sound({ chord: [low, third, fifth], third: [low, third], fifth: [low, fifth] }[$('part').value]);
}

for (const [key, { name }] of Object.entries(TUNINGS)) $('tuning').append(option(key, name));
NAMES.forEach((name, k) => $('root').append(option(k, name)));
$('tuning').value = 'equal';
$('root').value = '0';

$('stack').addEventListener('input', () => {
  stopClimb();
  showStack();
});
$('climb').addEventListener('click', () => {
  stopClimb();
  climb(0);
});
$('both').addEventListener('click', playBoth);
$('tuning').addEventListener('input', showTuning);
$('root').addEventListener('input', showChord);
$('tuned').addEventListener('click', () => play(false));
$('pure').addEventListener('click', () => play(true));
$('stop').addEventListener('click', () => {
  stopClimb();
  silence();
});
$('wheel').addEventListener('click', (event) => {
  const box = $('wheel').getBoundingClientRect();
  const hit = pickWheel(((event.clientX - box.left) * SIZE) / box.width, ((event.clientY - box.top) * SIZE) / box.height);
  if (!hit) return;
  $('root').value = String(hit.k);
  $('part').value = hit.part;
  showChord();
  play(false);
});

showStack();
showTuning();
