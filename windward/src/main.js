import { CRAFTS, DEG, bestVmg, boatSpeed, polarWithEdge } from './sail.js';
import { polarText, raceText, speedText, story } from './story.js';
import { drawPolar, drawScene } from './draw.js';
import { fleet, race } from './race.js';
import { clock, drawRace, raceLength } from './race-draw.js';
import { whatToShow } from './shown.js';

const $ = (id) => document.getElementById(id);

const sceneCanvas = $('scene');
const polarCanvas = $('polar');
const headingInput = $('heading');
const windInput = $('wind');

const raceCanvas = $('race');
const NARROW = 600; // CSS pixels below which canvases switch to their phone size
const DISTANCE = 1000;
const RACE_SECONDS = 8; // how long the animation of a whole race lasts
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

const polars = new Map();
let pending = false;
let boats = [];
let raceUpwind = true;
let raceT = 0;
let raceFrame = null;
let lastRace = null;

function colours() {
  const css = getComputedStyle(document.documentElement);
  const get = (name) => css.getPropertyValue(name).trim();
  return {
    ink: get('--ink'), muted: get('--muted'), rule: get('--rule'), accent: get('--accent'),
    wind: get('--wind'), go: get('--go'), panel: get('--panel'),
  };
}

// Draw at the screen's pixel density, in the canvas's own logical size: the
// size in its width and height attributes, or on a narrow screen the taller
// size in its data-narrow attribute, so text stays readable on a phone.
function context(canvas) {
  if (!canvas.dataset.w) {
    canvas.dataset.w = canvas.width;
    canvas.dataset.h = canvas.height;
  }
  const narrow = canvas.dataset.narrow && canvas.clientWidth > 0 && canvas.clientWidth < NARROW;
  const [w, h] = narrow ? canvas.dataset.narrow.split('x').map(Number)
    : [Number(canvas.dataset.w), Number(canvas.dataset.h)];
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function read() {
  const picked = document.querySelector('input[name="craft"]:checked');
  return {
    craft: CRAFTS[picked ? picked.value : 'dinghy'],
    heading: Number(headingInput.value),
    W: Number(windInput.value),
  };
}

// The polar and the edge of the no-go zone, worked out once per craft and
// wind. A polar takes a noticeable moment, so a web worker works it out while
// the page keeps showing the last one; without a worker it is done here.
// Only one job is out at a time, so dragging the wind slider does not queue
// up polars for winds already left behind: when a job comes back, the next
// render asks for whatever wind is chosen then.
let worker = null;
let busy = false;
let shown = null;
try {
  worker = new Worker(new URL('./polar-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (event) => {
    const { key, points, noGo } = event.data;
    const [name, W] = key.split(':');
    polars.set(key, { craft: CRAFTS[name], W: Number(W), points, noGo });
    busy = false;
    schedule();
  };
  worker.onerror = () => {
    worker = null;
    busy = false;
    schedule();
  };
} catch {
  worker = null;
}

// Returns the polar for this craft and wind, or the last one shown (null
// before the first) marked as not fresh while the worker is busy.
function polarFor(craft, W) {
  const key = `${craft.name}:${W}`;
  if (polars.has(key)) return { ...polars.get(key), fresh: true };
  if (worker) {
    if (!busy) {
      busy = true;
      worker.postMessage({ key, craft: craft.name, W });
    }
    return shown ? { ...shown, fresh: false } : null;
  }
  polars.set(key, { craft, W, ...polarWithEdge(W, craft) });
  return { ...polars.get(key), fresh: true };
}

function render() {
  pending = false;
  const { craft, heading, W } = read();
  const shownPolar = polarFor(craft, W);
  const state = boatSpeed(heading * DEG, W, craft);
  const view = whatToShow(shownPolar, state);
  if (view.fresh) shown = shownPolar;
  const { noGo } = view;
  const c = colours();

  $('heading-value').textContent = `${heading}°`;
  $('wind-value').textContent = speedText(W);
  $('story').textContent = story(craft, W, heading, state, noGo);

  const s = context(sceneCanvas);
  drawScene(s.ctx, s.w, s.h, { beta: heading * DEG, W, noGo: typeof noGo === 'number' ? noGo : null, state }, c);
  const p = context(polarCanvas);
  if (shownPolar === null) {
    $('polar-text').textContent = 'Working out the speed on every heading…';
    p.ctx.clearRect(0, 0, p.w, p.h);
    return;
  }
  const { points } = shownPolar;
  $('polar-text').textContent = polarText(shownPolar.craft, shownPolar.W, points, shownPolar.noGo);
  const { up, down } = bestVmg(points);
  // Until the new polar arrives the old one stays up, without the boat's dot,
  // which belongs to another craft or wind.
  drawPolar(p.ctx, p.w, p.h, {
    points, W: shownPolar.W, heading: { deg: heading, speed: view.dotSpeed }, up, down,
  }, c);

  // A new craft, wind or mark lines the boats up at the start again, once
  // the polar for them is in; until then the old race is cleared away.
  const raceKey = `${craft.name}:${W}:${document.querySelector('input[name="leg"]:checked')?.value}`;
  if (raceKey !== lastRace) {
    stopRace();
    raceT = 0;
    if (view.raceReady) {
      lastRace = raceKey;
      setUpRace(craft, W, points, noGo);
    } else {
      boats = [];
      $('race-text').textContent = 'Working out the race…';
    }
  }
  if (raceFrame === null) paintRace();
}


// The three boats for the craft, wind and mark now chosen.
function setUpRace(craft, W, points, noGo) {
  const picked = document.querySelector('input[name="leg"]:checked');
  raceUpwind = !picked || picked.value === 'up';
  const { up, down } = bestVmg(points);
  const best = raceUpwind ? up.deg : down.deg;
  boats = noGo === null ? [] : fleet(best, noGo, raceUpwind).map((b) => ({
    ...b, race: race(b.deg, W, craft, DISTANCE, raceUpwind),
  }));
  $('race-text').textContent = raceText(boats, raceUpwind, clock);
}

function paintRace() {
  const r = context(raceCanvas);
  const c = colours();
  const tint = [c.accent, c.go, c.wind];
  const painted = boats.map((b, i) => ({ ...b, colour: tint[i] }));
  drawRace(r.ctx, r.w, r.h, { boats: painted, t: raceT, upwind: raceUpwind, distance: DISTANCE }, c);
}

function stopRace() {
  if (raceFrame !== null) cancelAnimationFrame(raceFrame);
  raceFrame = null;
}

// Play the race in a few seconds, or jump to the finish when motion is unwelcome.
function startRace() {
  stopRace();
  const end = raceLength(boats);
  if (calm.matches || end === 0) {
    raceT = end;
    paintRace();
    return;
  }
  const began = performance.now();
  const step = (now) => {
    raceT = Math.min(end, ((now - began) / 1000) * (end / RACE_SECONDS));
    paintRace();
    raceFrame = raceT < end ? requestAnimationFrame(step) : null;
  };
  raceFrame = requestAnimationFrame(step);
}

function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(render);
}

// Asking for reduced motion mid-race jumps the race to its finish.
calm.addEventListener('change', () => {
  if (calm.matches && raceFrame !== null) startRace();
});

headingInput.addEventListener('input', schedule);
windInput.addEventListener('input', schedule);
$('crafts').addEventListener('change', schedule);
$('legs').addEventListener('change', schedule);
$('race-start').addEventListener('click', startRace);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', schedule);
window.addEventListener('resize', schedule);

render();
