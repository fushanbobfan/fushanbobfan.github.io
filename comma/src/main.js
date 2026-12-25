import { TUNINGS, NAMES, chord, pureChord, stacked } from './tuning.js';
import { drawDial, drawWheel, pickWheel, SIZE } from './wheel.js';
import { TUNING_NOTES, stackText, chordText, chordRows, size, meetText, rateText } from './readout.js';
import { pair, inTuning, INTERVALS } from './beats.js';
import { drawCombs, drawBeat, combX, WIDE } from './scope.js';
import { sound, silence, hold, retune, heard } from './sound.js';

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
const combs = surface($('combs'));
const beat = surface($('beat'));

let climbing = 0;
let held = false;
// Beats heard since the notes were struck, and the moment they were counted to.
let phase = 0;
let last = 0;
let loop = 0;
const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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

// The two notes of the beats section: the lower one follows the chord and the tuning.
function notes() {
  const interval = $('interval').value;
  const { lower, names, off } = inTuning(narrow(), root(), interval, Number($('octave').value));
  return { interval, names, tuned: off, ...pair(interval, lower, Number($('off').value)) };
}

function showNotes() {
  const now = notes();
  const off = Number($('off').value);
  $('off-value').textContent = size(off);
  $('off').setAttribute('aria-valuetext', size(off));
  $('meet-sentence').textContent = meetText(now.interval, now, now.names);
  $('rate-sentence').textContent = rateText(now.rate);
  drawCombs(combs, now.interval, now.lower, off, now.names);
  drawBeat(beat, now.interval, now.rate, phase);
  if (held) retune([now.lower, now.upper]);
}

function asTuned() {
  $('off').value = notes().tuned.toFixed(1);
  showNotes();
}

// Where the picture is wider than the screen, bring the shaded pair to the middle.
function showPair() {
  const { interval, lower } = notes();
  const pan = $('combs').parentElement;
  const x = (combX(INTERVALS[interval].up * lower, lower) / WIDE) * pan.scrollWidth;
  pan.scrollLeft = x - pan.clientWidth / 2;
}

function showHeld(value) {
  held = value;
  $('hold').textContent = held ? 'Let go' : 'Hold the notes';
}

// While the notes are held the picture slides along with them.
function frame() {
  const { interval, rate } = notes();
  const now = heard();
  phase += rate * (now - last);
  last = now;
  drawBeat(beat, interval, rate, phase);
  loop = requestAnimationFrame(frame);
}

function showChord() {
  drawWheel(wheel, narrow(), root());
  $('chord-sentence').textContent = chordText(narrow(), root());
  asTuned();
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
}

// Before any other sound: break off the climb and let go of held notes.
function clearStage() {
  stopClimb();
  cancelAnimationFrame(loop);
  showHeld(false);
}

function toggleHold() {
  const start = !held;
  clearStage();
  if (!start) {
    silence();
    return;
  }
  const { lower, upper } = notes();
  hold([lower, upper]);
  showHeld(true);
  phase = 0;
  last = 0;
  if (!still()) loop = requestAnimationFrame(frame);
}

// The first C beside the C that twelve fifths arrive at.
function playBoth() {
  clearStage();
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
  clearStage();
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
  clearStage();
  climb(0);
});
$('both').addEventListener('click', playBoth);
$('tuning').addEventListener('input', showTuning);
$('root').addEventListener('input', showChord);
$('tuned').addEventListener('click', () => play(false));
$('pure').addEventListener('click', () => play(true));
$('stop').addEventListener('click', () => {
  clearStage();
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

for (const id of ['octave', 'off']) $(id).addEventListener('input', showNotes);
$('interval').addEventListener('input', () => {
  asTuned();
  showPair();
});
$('hold').addEventListener('click', toggleHold);
$('to-tuning').addEventListener('click', asTuned);
$('to-pure').addEventListener('click', () => {
  $('off').value = '0';
  showNotes();
});

showStack();
showTuning();
showPair();
