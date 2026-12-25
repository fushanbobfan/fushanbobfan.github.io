import { TUNINGS, NAMES, chord, pureChord, stacked } from './tuning.js';
import { drawDial, drawWheel, pickWheel, SIZE } from './wheel.js';
import { TUNING_NOTES, stackText, chordText, chordRows, size, meetText, rateText, keyText, ownNote, lastText } from './readout.js';
import { pair, inTuning, INTERVALS } from './beats.js';
import { drawCombs, drawBeat, combX, WIDE } from './scope.js';
import { ORDER, LAST, cadence, withFifth } from './keys.js';
import { drawKeys, pickKey, WIDE as KEYS_WIDE } from './chart.js';
import { toHash, fromHash, LIMITS } from './link.js';
import { sound, silence, hold, retune, heard } from './sound.js';

const $ = (id) => document.getElementById(id);
const NOTE = 0.55;
const CHORD = 1.1;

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
const keys = surface($('keys'));

let climbing = 0;
let cadencing = 0;
let held = false;
// Beats heard since the notes were struck, and the moment they were counted to.
let phase = 0;
let last = 0;
let loop = 0;
const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// The tuning on the page; the menu's `own` is whatever the sliders have made of the last one.
let current = TUNINGS.equal.narrow;
const narrow = () => current;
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
  // Tunings set by hand can stray further than the slider usually goes.
  const reach = Math.max(50, Math.ceil(Math.abs(notes().tuned)));
  $('off').min = String(-reach);
  $('off').max = String(reach);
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
  $('key-sentence').textContent = keyText(narrow(), root());
  drawKeys(keys, narrow(), root());
  asTuned();
}

function showTuning() {
  $('tuning-note').textContent = TUNING_NOTES[$('tuning').value] ?? ownNote(narrow());
  $('last-sentence').textContent = lastText(narrow());
  for (const { k, input, said } of gives) {
    input.value = narrow()[k].toFixed(1);
    said.textContent = size(-narrow()[k]);
    input.setAttribute('aria-valuetext', said.textContent);
  }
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

function pickTuning(key) {
  clearTimeout(cadencing);
  if (key !== 'own') current = TUNINGS[key].narrow;
  showTuning();
  history.replaceState(null, '', toHash(key, narrow()));
}

function openAddress() {
  const found = fromHash(location.hash || '#equal');
  if (!found) {
    // Not a tuning: keep the one on the page, and let the address say so.
    history.replaceState(null, '', toHash($('tuning').value, narrow()));
    return;
  }
  $('tuning').value = found.key;
  current = found.narrow;
}

// A slider for each fifth but the last.
const gives = ORDER.filter((k) => k !== LAST).map((k) => {
  const field = document.createElement('div');
  const label = document.createElement('label');
  const input = document.createElement('input');
  const said = document.createElement('span');
  field.className = 'field';
  Object.assign(input, { type: 'range', id: `give-${k}`, step: '0.1', min: String(LIMITS.min), max: String(LIMITS.max) });
  label.htmlFor = input.id;
  label.append(`${NAMES[k]} to ${NAMES[(k + 1) % 12]}: `, said);
  field.append(label, input);
  $('gives').append(field);
  input.addEventListener('input', () => {
    current = withFifth(narrow(), k, Number(input.value));
    $('tuning').value = 'own';
    pickTuning('own');
  });
  return { k, input, said };
});

function stopClimb() {
  $('stack-sentence').setAttribute('aria-live', 'polite');
  clearTimeout(climbing);
}

// Before any other sound: break off the climb or cadence and let go of held notes.
function clearStage() {
  stopClimb();
  clearTimeout(cadencing);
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

function playKey(k) {
  clearStage();
  $('root').value = String(k);
  showChord();
  const chords = cadence(narrow(), k);
  const next = (i) => {
    const last = i === chords.length - 1;
    sound(chords[i], last ? 2.4 : CHORD + 0.1);
    if (!last) cadencing = setTimeout(next, CHORD * 1000, i + 1);
  };
  next(0);
}

function play(pure) {
  clearStage();
  const [low, third, fifth] = (pure ? pureChord : chord)(narrow(), root());
  sound({ chord: [low, third, fifth], third: [low, third], fifth: [low, fifth] }[$('part').value]);
}

for (const [key, { name }] of Object.entries(TUNINGS)) $('tuning').append(option(key, name));
$('tuning').append(option('own', 'Your own'));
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
$('tuning').addEventListener('input', () => pickTuning($('tuning').value));
$('root').addEventListener('input', () => {
  clearTimeout(cadencing);
  showChord();
});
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

$('play-key').addEventListener('click', () => playKey(root()));
$('play-far').addEventListener('click', () => playKey((root() + 6) % 12));
$('keys').addEventListener('click', (event) => {
  const box = $('keys').getBoundingClientRect();
  const k = pickKey(((event.clientX - box.left) * KEYS_WIDE) / box.width);
  if (k !== null) playKey(k);
});
addEventListener('hashchange', () => {
  clearTimeout(cadencing);
  openAddress();
  showTuning();
});

openAddress();
showStack();
showTuning();
showPair();
