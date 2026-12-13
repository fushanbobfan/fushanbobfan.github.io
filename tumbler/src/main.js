import { SHAPES, outline, clampInside, inside } from './shapes.js';
import { evolute, restMap } from './map.js';
import { bodyOf, massOf } from './mass.js';
import { equilibria, profile, pose, settleFrom, torqueSign, wrap } from './rest.js';
import { clear, sceneView, drawFloor, drawToy, drawBalance, plotView, drawPlot, mapView, drawMap } from './draw.js';
import { formatAngle, formatCm, formatShare, restSentence, letGoSentence, motionSentence, floorText, mapSentence, sharesText } from './readout.js';
import { rockingPeriod } from './roll.js';
import { startMotion, push, advance, lastSwing, thetaOfMotion, reach, atRest } from './motion.js';

const $ = (id) => document.getElementById(id);
const scene = $('scene');
const plot = $('plot');
const sctx = scene.getContext('2d');
const pctx = plot.getContext('2d');
const mapCanvas = $('map');
const mctx = mapCanvas.getContext('2d');

const DEG = Math.PI / 180;

export const PRESETS = {
  rolypoly: { shape: 'egg', kind: 'shell', share: 60, ballast: { x: 0, y: -0.05 }, tilt: 35 },
  topheavy: { shape: 'egg', kind: 'shell', share: 60, ballast: { x: 0, y: 0.04 }, tilt: 10 },
  ellipse: { shape: 'ellipse', kind: 'solid', share: 0, ballast: { x: 0, y: 0 }, tilt: 50 },
  triangle: { shape: 'triangle', kind: 'solid', share: 0, ballast: { x: 0, y: 0 }, tilt: 20 },
  wheel: { shape: 'disc', kind: 'shell', share: 30, ballast: { x: 0.03, y: -0.03 }, tilt: 0 },
  pebble: { shape: 'pebble', kind: 'solid', share: 25, ballast: { x: 0.02, y: -0.01 }, tilt: -60 },
};

const state = {
  shape: $('shape').value,
  kind: $('kind').value,
  share: Number($('share').value) / 100,
  theta: Number($('tilt').value) * DEG,
  ballast: { ...PRESETS.rolypoly.ballast },
  drag: null,
  frame: 0,
  resist: Number($('resist').value),
  motion: null,
  lastTime: null,
};

// How hard one press of a push button spins the toy, in radians per second.
const PUSH = 6;

const cache = new Map();
function bodyFor(shape, kind) {
  const key = `${shape}/${kind}`;
  if (!cache.has(key)) {
    const s = SHAPES[shape];
    const pts = outline(s, 360);
    cache.set(key, { body: bodyOf(s, kind), outline: pts, reach: Math.max(...pts.map((q) => Math.hypot(q.x, q.y))) });
  }
  return cache.get(key);
}

// The count of rests for every place of the centre of mass depends only on
// the outline, so it is worked out once per shape.
const maps = new Map();
function mapFor(key) {
  if (!maps.has(key)) {
    const shape = SHAPES[key];
    const pts = outline(shape, 360);
    const pad = 0.004;
    const box = {
      x0: Math.min(...pts.map((q) => q.x)) - pad,
      x1: Math.max(...pts.map((q) => q.x)) + pad,
      y0: Math.min(...pts.map((q) => q.y)) - pad,
      y1: Math.max(...pts.map((q) => q.y)) + pad,
    };
    const cols = 160;
    const rows = Math.round((cols * (box.y1 - box.y0)) / (box.x1 - box.x0));
    const map = restMap(shape, box, cols, rows, (q) => inside(shape, q, 0, 180));
    const tally = new Map();
    let total = 0;
    for (const v of map) {
      if (v < 1) continue;
      tally.set(v, (tally.get(v) || 0) + 1);
      total++;
    }
    const shares = [...tally.entries()].sort((a, b) => a[0] - b[0]).map(([n, c]) => [n, c / total]);
    maps.set(key, { box, cols, rows, map, shares, outline: pts, evolute: evolute(shape, 720) });
  }
  return maps.get(key);
}

let model = null;
// What the last frame drew, for turning pointer positions back into the toy's frame.
const ui = { view: null, plot: null, map: null };
function rebuild() {
  const s = SHAPES[state.shape];
  state.ballast = clampInside(s, state.ballast);
  const { body, outline: pts, reach } = bodyFor(state.shape, state.kind);
  const { G, k2 } = massOf(body, state.ballast, state.share);
  const eq = equilibria(s, G);
  model = { s, body, pts, reach, G, k2, eq, prof: profile(s, G, 361) };
}

function say(text) {
  $('status').textContent = text;
}

function syncInputs() {
  $('shape').value = state.shape;
  $('kind').value = state.kind;
  $('share').value = String(Math.round(state.share * 100));
  $('tilt').value = String(Math.round(state.theta / DEG));
}

function render(time) {
  state.frame = 0;
  if (state.motion && !state.motion.settled) {
    const dt = state.lastTime === null || !(time > state.lastTime) ? 1 / 60 : (time - state.lastTime) / 1000;
    state.lastTime = time;
    advance(state.motion, dt, state.resist);
    state.theta = thetaOfMotion(state.motion);
    $('tilt').value = String(Math.round(state.theta / DEG));
    const settledAt = atRest(state.motion, model.eq);
    if (settledAt) {
      say(`Came to rest ${formatAngle(settledAt.theta)}.`);
      state.motion.settled = true;
      state.theta = settledAt.theta;
      $('tilt').value = String(Math.round(state.theta / DEG));
    }
  }
  const { s, G, eq, prof } = model;
  $('resist-value').textContent = state.resist === 0 ? 'none' : `${state.resist.toFixed(1)} per second`;
  $('share-value').textContent = formatShare(state.share);
  $('tilt-value').textContent = formatAngle(state.theta);

  clear(sctx);
  const view = sceneView(scene);
  drawFloor(sctx, view, state.motion ? state.motion.roll.x : 0);
  const P = pose(s, state.theta);
  drawToy(sctx, view, P, { outline: model.pts, kind: state.kind, ballast: state.ballast, share: state.share, reach: model.reach });
  const dir = eq.neutral ? 0 : torqueSign(s, G, state.theta);
  const resting = eq.rests.some((r) => Math.abs(wrap(r.theta - state.theta)) < 0.5 * DEG);
  drawBalance(sctx, view, P, G, resting ? 0 : dir);
  view.pose = P;
  ui.view = view;

  clear(pctx);
  ui.plot = plotView(plot, prof, state.motion ? reach(state.motion) : null);
  drawPlot(pctx, ui.plot, prof, eq.rests, state.theta, state.motion ? reach(state.motion) : null);

  const uniform = state.share === 0 || (state.ballast.x === model.body.centre.x && state.ballast.y === model.body.centre.y);
  $('rest-sentence').textContent = restSentence(eq, uniform && state.shape !== 'disc');
  const target = settleFrom(s, G, state.theta, eq);
  const rolling = state.motion && !state.motion.settled;
  $('letgo-sentence').textContent = rolling ? '' : letGoSentence(eq, state.theta, dir, target);

  const stable = eq.rests.filter((r) => r.stable);
  const balance = eq.rests.filter((r) => !r.stable);
  const describe = (r) => `${formatAngle(r.theta)} (centre of mass ${formatCm(r.height)} up)`;
  $('r-rests').textContent = eq.neutral ? 'anywhere' : stable.map(describe).join('; ');
  $('r-balance').textContent = eq.neutral ? 'anywhere' : balance.map(describe).join('; ');
  const upright = pose(s, 0).toFloor(G);
  const side = Math.abs(upright.x) < 5e-4 ? 'on the centre line' : `${formatCm(Math.abs(upright.x))} ${upright.x < 0 ? 'left' : 'right'} of the contact point`;
  $('r-com').textContent = `${formatCm(upright.y)} above the floor, ${side}`;
  $('r-height').textContent = formatCm(P.toFloor(G).y);

  const M = mapFor(state.shape);
  clear(mctx);
  ui.map = mapView(mapCanvas, M.box);
  drawMap(mctx, ui.map, { ...M, G, ballast: state.ballast, share: state.share });
  $('map-sentence').textContent = mapSentence(eq);
  $('r-map-shares').textContent = sharesText(M.shares);

  const here = eq.rests.find((r) => Math.abs(wrap(r.theta - state.theta)) < 0.5 * DEG);
  const nearest = here && here.stable ? here : target;
  const T = nearest ? rockingPeriod(s, G, model.k2, nearest.phi) : null;
  $('r-period').textContent = T === null ? 'none: it is balanced everywhere' : !Number.isFinite(T) ? 'too slow to measure' : `${T.toFixed(2)} s per swing, ${formatAngle(nearest.theta)}`;
  const m = state.motion;
  const swing = m ? lastSwing(m) : null;
  $('r-swing').textContent = swing === null ? (m ? 'timing…' : 'let it go to time one') : `${swing.toFixed(2)} s`;
  $('r-floor').textContent = m ? floorText(m.minN, m.maxGrip) : 'let it go to see';
  $('motion-sentence').textContent = m ? motionSentence(eq, reach(m), m.settled, m.minN) : '';
  if (m && !m.settled) schedule();
}

function schedule() {
  if (state.frame) return;
  state.frame = requestAnimationFrame(render);
}

function update() {
  rebuild();
  schedule();
}

// Any hand on the toy stops it rolling.
function hold() {
  state.motion = null;
  state.lastTime = null;
}

function release(omega) {
  state.motion = startMotion(model, state.theta, omega);
  state.lastTime = null;
  say('');
  schedule();
}

$('let-go').addEventListener('click', () => release(0));
$('push-left').addEventListener('click', () => (state.motion && !state.motion.settled ? (push(state.motion, PUSH), schedule()) : release(PUSH)));
$('push-right').addEventListener('click', () => (state.motion && !state.motion.settled ? (push(state.motion, -PUSH), schedule()) : release(-PUSH)));
$('stop').addEventListener('click', () => {
  hold();
  say('Held still where it was.');
  schedule();
});
$('resist').addEventListener('input', () => {
  state.resist = Number($('resist').value);
  if (state.motion) state.motion.settled = false;
  schedule();
});

$('shape').addEventListener('change', () => {
  hold();
  state.shape = $('shape').value;
  say('');
  update();
});
$('kind').addEventListener('change', () => {
  hold();
  say('');
  state.kind = $('kind').value;
  update();
});
$('share').addEventListener('input', () => {
  hold();
  say('');
  state.share = Number($('share').value) / 100;
  update();
});
$('tilt').addEventListener('input', () => {
  hold();
  say('');
  state.theta = Number($('tilt').value) * DEG;
  schedule();
});

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    hold();
    Object.assign(state, { shape: p.shape, kind: p.kind, share: p.share / 100, theta: p.tilt * DEG, ballast: { ...p.ballast } });
    say('');
    rebuild();
    syncInputs();
    schedule();
  });
}

$('to-rest').addEventListener('click', () => {
  hold();
  const target = settleFrom(model.s, model.G, state.theta, model.eq);
  if (!target) {
    say('It is balanced everywhere, so it stays put.');
    return;
  }
  state.theta = target.theta;
  syncInputs();
  say(`Settled ${formatAngle(target.theta)}.`);
  schedule();
});

$('centre-weight').addEventListener('click', () => {
  hold();
  state.ballast = { ...model.body.centre };
  say('The weight now sits at the middle of the shape, so the toy rests wherever an evenly weighted one would.');
  update();
});

function canvasPoint(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
}

function moveBallastTo(px) {
  const view = ui.view;
  const q = view.pose.toBody(view.toFloor(px));
  state.ballast = clampInside(model.s, q);
  if (state.share === 0) {
    state.share = 0.3;
    syncInputs();
    say('Gave the weight a 30% share so moving it does something.');
  }
  update();
}

scene.addEventListener('pointerdown', (e) => {
  if (!ui.view) return;
  const p = canvasPoint(scene, e);
  const b = ui.view.toPx(ui.view.pose.toFloor(state.ballast));
  say('');
  state.drag = Math.hypot(p.x - b.x, p.y - b.y) < 22 ? { kind: 'ballast' } : { kind: 'roll', x: p.x, theta: state.theta };
  hold();
  scene.setPointerCapture?.(e.pointerId);
  scene.classList.add('dragging');
});
scene.addEventListener('pointermove', (e) => {
  if (!state.drag) return;
  const p = canvasPoint(scene, e);
  if (state.drag.kind === 'ballast') {
    moveBallastTo(p);
  } else {
    // Rolling to the right turns the toy clockwise by the distance over its size.
    const turn = (p.x - state.drag.x) / (ui.view.scale * 0.06);
    state.theta = wrap(state.drag.theta - turn);
    syncInputs();
    schedule();
  }
});
const endDrag = () => {
  state.drag = null;
  scene.classList.remove('dragging');
};
scene.addEventListener('pointerup', endDrag);
scene.addEventListener('pointercancel', endDrag);

scene.addEventListener('keydown', (e) => {
  const step = 0.002;
  const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  const m = moves[e.key];
  if (!m) return;
  e.preventDefault?.();
  hold();
  say('');
  // Arrow keys move the weight as seen on screen, so turn the step into the toy's frame.
  const P = ui.view.pose;
  const here = P.toFloor(state.ballast);
  const there = P.toBody({ x: here.x + m[0], y: here.y + m[1] });
  state.ballast = clampInside(model.s, there);
  if (state.share === 0) {
    state.share = 0.3;
    syncInputs();
  }
  update();
});

plot.addEventListener('pointerdown', (e) => {
  if (!ui.plot) return;
  hold();
  say('');
  const p = canvasPoint(plot, e);
  state.theta = Math.max(-Math.PI, Math.min(Math.PI, ui.plot.theta(p.x)));
  syncInputs();
  schedule();
});

// Put the centre of mass where the map is clicked by moving the weight.
function moveCentreTo(e) {
  const r = mapCanvas.getBoundingClientRect();
  const px = { x: ((e.clientX - r.left) / r.width) * mapCanvas.width, y: ((e.clientY - r.top) / r.height) * mapCanvas.height };
  const q = ui.map.toBody(px);
  if (state.share < 0.05) {
    state.share = 0.5;
    syncInputs();
  }
  const f = state.share;
  const c = model.body.centre;
  const want = { x: (q.x - (1 - f) * c.x) / f, y: (q.y - (1 - f) * c.y) / f };
  state.ballast = clampInside(model.s, want);
  const reached = Math.hypot(state.ballast.x - want.x, state.ballast.y - want.y) < 1e-6;
  let note = '';
  if (!reached) {
    note = f >= 0.9
      ? 'Even at the largest share the weight cannot put the centre of mass that far out.'
      : 'The weight cannot go far enough at this share to put the centre of mass there; give it a bigger share.';
  }
  say(note);
  update();
}
let mapDrag = false;
mapCanvas.addEventListener('pointerdown', (e) => {
  if (!ui.map) return;
  hold();
  mapDrag = true;
  mapCanvas.setPointerCapture?.(e.pointerId);
  moveCentreTo(e);
});
mapCanvas.addEventListener('pointermove', (e) => {
  if (mapDrag) moveCentreTo(e);
});
mapCanvas.addEventListener('pointerup', () => {
  mapDrag = false;
});
mapCanvas.addEventListener('pointercancel', () => {
  mapDrag = false;
});

update();
