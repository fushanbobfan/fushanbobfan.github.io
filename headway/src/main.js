import { newSim, advance, delay, bunches, setRule } from './route.js';
import { drawLoop, drawDiagram, drawWaits, pickBus } from './draw.js';
import { waitSummary, journey } from './waits.js';
import { STOPS } from './timetable.js';
import { bunchText, growthText, planText, gapsText, loadsText, waitText, shareText, ruleText, spanText, tradeText, formatSpan } from './readout.js';

const $ = (id) => document.getElementById(id);
const loop = $('loop');
const diagram = $('diagram');
const waits = $('waits');

export const PRESETS = {
  morning: { buses: 4, demand: 1.2, board: 5, arrive: 'random', controls: 0 },
  clockwork: { buses: 4, demand: 1.2, board: 5, arrive: 'clockwork', controls: 0 },
  late: { buses: 4, demand: 1.2, board: 5, arrive: 'clockwork', controls: 0, hold: true },
  cards: { buses: 4, demand: 1.2, board: 1.5, arrive: 'random', controls: 0 },
  rule: { buses: 4, demand: 1.2, board: 5, arrive: 'random', controls: 4 },
  full: { buses: 3, demand: 1.6, board: 5, arrive: 'random', controls: 0 },
};

const HOLD = 60;
let sim;
// The same day with nobody held back.
let alone;
let seed = 1;
let paused = false;
let last = null;
let sayTimer = 0;
let wordsIn = 0;

// Draw at the screen's own resolution while keeping 900-wide coordinates.
const ratio = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1));
const contexts = [loop, diagram, waits].map((canvas) => {
  canvas.width *= ratio;
  canvas.height *= ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  return ctx;
});

const settings = () => ({
  buses: Number($('buses').value),
  perMinute: Number($('demand').value),
  board: Number($('board').value),
  clockwork: $('arrive').value === 'clockwork',
  seed,
});

const rule = () => {
  const controls = Number($('controls').value);
  return { share: controls ? Number($('share').value) / 100 : 0, controls: controls || STOPS };
};

function say(text) {
  $('status').textContent = text;
  sayTimer = text ? 4 : 0;
}

function show(words = true) {
  drawLoop(contexts[0], sim);
  drawDiagram(contexts[1], sim);
  drawWaits(contexts[2], sim, Number($('stop').value));
  if (words) showWords();
}

function showWords() {
  const now = bunchText(bunches(sim), sim.buses.length);
  if ($('bunch-sentence').textContent !== now) $('bunch-sentence').textContent = now;
  $('r-gaps').textContent = gapsText(sim);
  $('r-loads').textContent = loadsText(sim);
  const summary = waitSummary(sim);
  $('wait-sentence').textContent = waitText(summary);
  $('share-sentence').textContent = shareText(summary);
  showTrade();
}

function showTrade() {
  const from = sim.settings.share ? Math.max(sim.time - 3600, sim.ruleSince) : sim.time - 3600;
  const ruled = sim.settings.share ? journey(sim, from) : null;
  const free = journey(alone, from);
  $('trade-span').textContent = spanText(sim);
  for (const [name, j] of [['alone', free], ['ruled', ruled]]) {
    $(`${name}-wait`).textContent = j ? formatSpan(j.wait) : '–';
    $(`${name}-ride`).textContent = j ? formatSpan(j.ride) : '–';
    $(`${name}-both`).textContent = j ? formatSpan(j.wait + j.ride) : '–';
  }
  $('trade-sentence').textContent = tradeText(free, ruled);
}

function showRule() {
  $('share-value').textContent = `${$('share').value}%`;
  $('rule-sentence').textContent = ruleText(sim.settings, sim.plan);
}

// Offer the buses there are, keeping the choice if it is still one of them.
function listBuses(count) {
  const select = $('hold-bus');
  const chosen = Number(select.value) < count ? select.value : '0';
  select.replaceChildren(...Array.from({ length: count }, (_, j) => {
    const option = document.createElement('option');
    option.value = String(j);
    option.textContent = `bus ${j + 1}`;
    return option;
  }));
  select.value = chosen || '0';
}

function restart() {
  const s = settings();
  if ($('hold-bus').options.length !== s.buses) listBuses(s.buses);
  $('buses-value').textContent = String(s.buses);
  $('demand-value').textContent = `one every ${formatSpan(60 / s.perMinute)}`;
  $('board-value').textContent = `${s.board} s`;
  sim = newSim({ ...s, ...rule() });
  alone = newSim(s);
  showRule();
  $('growth-sentence').textContent = growthText(s);
  $('r-plan').textContent = planText(sim);
  show();
}

function setPaused(value) {
  paused = value;
  last = null;
  if (paused) show();
  $('pause').textContent = paused ? 'Run' : 'Pause';
}

function holdUp(id) {
  delay(sim, id, HOLD);
  delay(alone, id, HOLD);
  say(`Bus ${id + 1} is held up for a minute.`);
  show();
}

for (const id of ['buses', 'demand', 'board', 'arrive']) {
  $(id).addEventListener('input', () => {
    say('');
    restart();
  });
}

for (const id of ['controls', 'share']) {
  $(id).addEventListener('input', () => {
    setRule(sim, rule());
    // Let a held bus go at once, even while paused.
    advance(sim, 0);
    showRule();
    show();
  });
}

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    for (const id of ['buses', 'demand', 'board', 'arrive', 'controls']) $(id).value = String(p[id]);
    $('share').value = '100';
    say('');
    restart();
    if (p.hold) holdUp(0);
    setPaused(false);
  });
}

$('hold').addEventListener('click', () => holdUp(Number($('hold-bus').value)));

$('again').addEventListener('click', () => {
  seed++;
  say('');
  restart();
  setPaused(false);
});

$('pause').addEventListener('click', () => setPaused(!paused));

const pointed = (event) => {
  const box = loop.getBoundingClientRect();
  return pickBus(sim, ((event.clientX - box.left) * 900) / box.width, ((event.clientY - box.top) * 424) / box.height);
};
loop.addEventListener('click', (event) => {
  const id = pointed(event);
  if (id >= 0) holdUp(id);
});

function frame(now) {
  const seconds = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
  last = now;
  if (sayTimer > 0) {
    sayTimer -= seconds;
    if (sayTimer <= 0) say('');
  }
  if (!paused) {
    const step = seconds * Number($('speed').value);
    advance(sim, step);
    advance(alone, step);
    // Twice a second is as fast as the numbers can be read.
    wordsIn -= seconds;
    show(wordsIn <= 0);
    if (wordsIn <= 0) wordsIn = 0.5;
  }
  requestAnimationFrame(frame);
}

for (let s = 0; s < STOPS; s++) {
  const option = document.createElement('option');
  option.value = String(s);
  option.textContent = `stop ${s + 1}`;
  $('stop').append(option);
}
$('stop').addEventListener('input', () => show());

restart();
if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
  // Show where the morning leads, and leave the movement to the reader.
  advance(sim, 2 * 3600);
  advance(alone, 2 * 3600);
  show();
  setPaused(true);
}
requestAnimationFrame(frame);
