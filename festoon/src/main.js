import { catenary, parabola } from './catenary.js';
import { createChain, setLength, step, shake, hold, compare, fastest } from './chain.js';
import { fitView, sceneBox } from './view.js';
import { clear, drawGrid, drawScaleBar, drawPost, drawCurve, drawChain, drawPull, drawArch, drawBridge, COLORS } from './draw.js';
import { summarize, shapeSentence, pullSentence, settleSentence, formatLength, formatTimes, angleText, archSentence, bridgeSentence, formatShare } from './readout.js';
import { cable, catenaryThrough, parabolaThrough, gapTo } from './bridge.js';
import { SHAPES, fixedRise, buildArch, bestThrust, minThickness, thrustPoints } from './arch.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const ctx = canvas.getContext('2d');

const inputs = {
  span: $('span'),
  rise: $('rise'),
  length: $('length'),
  links: $('links'),
};

export const PRESETS = {
  line: { span: 12, rise: 0, length: 12.3 },
  garland: { span: 6, rise: 0, length: 8 },
  necklace: { span: 3, rise: 0, length: 9 },
  uneven: { span: 10, rise: 4, length: 14 },
  taut: { span: 12, rise: 0, length: 12.12 },
  loop: { span: 2, rise: 0, length: 20 },
};

// The chain must stay a little longer than the straight line between the
// posts: a chain pulled perfectly straight would need an endless pull.
const MIN_SLACK = 1.002;
const DT = 1 / 60;

const state = {
  A: { x: 0, y: 0 },
  span: Number(inputs.span.value),
  rise: Number(inputs.rise.value),
  length: Number(inputs.length.value),
  links: Number(inputs.links.value),
  paused: false,
  dragging: null,
  view: null,
  chain: null,
  cat: null,
  par: null,
  summary: null,
  frame: 0,
};

const B = () => ({ x: state.A.x + state.span, y: state.A.y + state.rise });

function say(text) {
  $('status').textContent = text;
}

// Shorten the reach between the posts if the chain cannot span it.
function keepReachable() {
  const reach = state.length / MIN_SLACK;
  const d = Math.hypot(state.span, state.rise);
  if (d <= reach) return false;
  // Scale both towards the left post, then round towards zero onto the
  // sliders' 1 cm steps so the posts never end up out of reach.
  const k = reach / d;
  const toStep = (v) => Math.trunc(v * 100) / 100;
  state.span = toStep(state.span * k);
  state.rise = toStep(state.rise * k);
  // The posts stay at least 2 m apart, as on the slider; the height
  // difference gives way instead.
  if (state.span < 2) {
    state.span = 2;
    state.rise = Math.sign(state.rise) * toStep(Math.sqrt(reach * reach - 4));
  }
  return true;
}

function refitView() {
  const lowest = Math.min(state.cat.lowest.y, ...state.chain.y);
  state.view = fitView(sceneBox(state.A, B(), lowest), canvas.width, canvas.height, 0.07);
}

function updateCurves() {
  state.cat = catenary(state.A, B(), state.length);
  state.par = parabola(state.A, B(), state.length);
  state.summary = summarize(state.cat, state.par);
  writeReadout();
}

function syncInputs() {
  inputs.span.value = state.span.toFixed(2);
  inputs.rise.value = state.rise.toFixed(2);
  inputs.length.value = state.length.toFixed(2);
  inputs.links.value = String(state.links);
  $('span-value').textContent = formatLength(state.span);
  $('rise-value').textContent = Math.abs(state.rise) < 0.05
    ? 'level with the left'
    : `${formatLength(Math.abs(state.rise))} ${state.rise > 0 ? 'higher' : 'lower'}`;
  $('length-value').textContent = formatLength(state.length);
  $('links-value').textContent = String(state.links);
}

function writeReadout() {
  const s = state.summary;
  const level = Math.abs(s.rise) < 0.05;
  const height = level ? 'level' : `the right ${formatLength(Math.abs(s.rise))} ${s.rise > 0 ? 'higher' : 'lower'}`;
  $('r-span').textContent = `${formatLength(s.span)} apart, ${height}; chain ${(s.slack * 100).toFixed(1)}% longer than the gap`;
  $('r-sag').textContent = formatLength(s.sag);
  $('r-para').textContent = formatLength(s.paraSag);
  $('r-gap').textContent = formatLength(s.gap);
  $('r-pull-h').textContent = `${formatTimes(s.horizontal)} the chain's weight`;
  $('r-pull-left').textContent = `${formatTimes(s.left)} W, ${angleText(s.angleLeft)}`;
  $('r-pull-right').textContent = `${formatTimes(s.right)} W, ${angleText(s.angleRight)}`;
  $('shape-sentence').textContent = shapeSentence(s);
  $('pull-sentence').textContent = pullSentence(s);
}

function drop() {
  state.chain = createChain(state.A, B(), state.length, state.links);
  refitView();
}

function changed({ redrop = false, refit = true } = {}) {
  syncInputs();
  updateCurves();
  if (redrop || !state.chain) drop();
  else {
    setLength(state.chain, state.length);
    // While paused the chain does not move by itself, but it still hangs
    // from the posts and keeps its length.
    if (state.paused) hold(state.chain, state.A, B());
    if (refit) refitView();
  }
}

function readInputs(which) {
  state.span = Number(inputs.span.value);
  state.rise = Number(inputs.rise.value);
  state.length = Number(inputs.length.value);
  if (keepReachable()) {
    if (which === 'length') {
      // The chain was made shorter than the gap: move the posts in rather than stretch it.
      say('The chain is too short to reach that far, so the posts moved closer.');
    } else {
      say('The chain is pulled as tight as it goes; the post cannot move farther.');
    }
  } else {
    say('');
  }
}

for (const key of ['span', 'rise', 'length']) {
  inputs[key].addEventListener('input', () => {
    readInputs(key);
    changed();
  });
}

inputs.links.addEventListener('input', () => {
  state.links = Number(inputs.links.value);
  changed({ redrop: true });
});

for (const button of document.querySelectorAll('[data-preset]')) {
  button.addEventListener('click', () => {
    const p = PRESETS[button.dataset.preset];
    Object.assign(state, p);
    state.A = { x: 0, y: 0 };
    say('');
    changed({ redrop: true });
  });
}

$('drop').addEventListener('click', () => {
  drop();
  if (state.paused) togglePause();
});
$('shake').addEventListener('click', () => {
  shake(state.chain, Math.max(0.02, state.length * 0.01));
  if (state.paused) togglePause();
});
$('pause').addEventListener('click', () => togglePause());

function togglePause() {
  state.paused = !state.paused;
  $('pause').setAttribute('aria-pressed', String(state.paused));
  $('pause').textContent = state.paused ? 'Resume' : 'Pause';
}

// Dragging a post.

function pointerWorld(e) {
  const r = canvas.getBoundingClientRect();
  const px = ((e.clientX - r.left) * canvas.width) / r.width;
  const py = ((e.clientY - r.top) * canvas.height) / r.height;
  return { px, py, world: state.view.toWorld(px, py) };
}

canvas.addEventListener('pointerdown', (e) => {
  const { px, py } = pointerWorld(e);
  for (const [name, P] of [['right', B()], ['left', state.A]]) {
    const p = state.view.toPx(P.x, P.y);
    if (Math.hypot(p.x - px, p.y - py) < 20) {
      state.dragging = name;
      canvas.classList.add('dragging');
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!state.dragging) return;
  const { world } = pointerWorld(e);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v) => Math.round(v * 100) / 100;
  const right = B();
  if (state.dragging === 'right') {
    state.span = clamp(round(world.x - state.A.x), 2, 16);
    state.rise = clamp(round(world.y - state.A.y), -6, 6);
  } else {
    state.span = clamp(round(right.x - world.x), 2, 16);
    state.rise = clamp(round(right.y - world.y), -6, 6);
  }
  const held = keepReachable();
  if (state.dragging === 'left') state.A = { x: right.x - state.span, y: right.y - state.rise };
  say(held ? 'The chain is pulled as tight as it goes; the post cannot move farther.' : '');
  changed({ refit: false });
});

function endDrag() {
  if (!state.dragging) return;
  state.dragging = null;
  canvas.classList.remove('dragging');
  refitView();
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// Drawing.

function render() {
  const { view, chain, cat, par, summary } = state;
  clear(ctx, view);
  const grid = drawGrid(ctx, view);
  drawScaleBar(ctx, view, grid, formatLength(grid));
  drawPost(ctx, view, state.A, state.dragging === 'left');
  drawPost(ctx, view, B(), state.dragging === 'right');
  if ($('show-parabola').checked) {
    drawCurve(ctx, view, par.y, par.left.x, par.right.x, { color: COLORS.parabola, dash: [2, 5], width: 2.5 });
  }
  drawChain(ctx, view, chain);
  if ($('show-catenary').checked) {
    drawCurve(ctx, view, cat.y, cat.left.x, cat.right.x, { color: COLORS.catenary, dash: [9, 6], width: 2 });
  }
  if ($('show-pull').checked) {
    const pxPerWeight = 60;
    drawPull(ctx, view, cat.left, cat.slope(cat.left.x), summary.left, pxPerWeight, 'left');
    drawPull(ctx, view, cat.right, cat.slope(cat.right.x), summary.right, pxPerWeight, 'right');
  }
}

// The chain moves in fixed substeps of 1/240 s, as many as the time since
// the last frame holds, so it falls at the same pace on any screen. Time
// left over carries to the next frame. A gap longer than a quarter of a
// second (a hidden tab) is not made up.
const SUBSTEP = 1 / 240;
let lastTime = null;
let owed = 0;

function frame(time) {
  const elapsed = lastTime === null || !(time > lastTime) ? DT : (time - lastTime) / 1000;
  lastTime = time;
  owed += Math.min(elapsed, 0.25);
  const substeps = Math.floor(owed / SUBSTEP + 1e-9);
  owed -= substeps * SUBSTEP;
  if (!state.paused && substeps > 0) step(state.chain, state.A, B(), substeps * SUBSTEP, { substeps });
  render();
  if (state.frame++ % 10 === 0) {
    const { worst } = compare(state.chain, state.cat.y);
    const speed = state.paused ? 0 : fastest(state.chain, SUBSTEP);
    $('settle-sentence').textContent = settleSentence(worst, speed);
  }
  requestAnimationFrame(frame);
}

// The arch below the chain.

const ARCH_SPAN = 10;
const ARCH_BLOCKS = 32;
const archCanvas = $('arch');
const archCtx = archCanvas.getContext('2d');
const minimumCache = new Map();

function archMinimum(shape, rise) {
  const key = `${shape}:${rise}`;
  if (!minimumCache.has(key)) {
    minimumCache.set(key, minThickness(SHAPES[shape](ARCH_SPAN, rise), ARCH_SPAN, ARCH_BLOCKS));
  }
  return minimumCache.get(key);
}

export function updateArch() {
  const shape = $('arch-shape').value;
  const fixed = fixedRise(shape, ARCH_SPAN);
  const riseInput = $('arch-rise');
  riseInput.disabled = fixed !== null;
  const rise = fixed ?? Number(riseInput.value);
  const thickness = Number($('arch-thickness').value);
  $('arch-rise-value').textContent = fixed === null ? formatLength(rise) : `${formatLength(rise)}, set by the shape`;
  $('arch-thickness-value').textContent = `${formatLength(thickness)}, ${formatShare(thickness / ARCH_SPAN)} of the span`;

  const curve = SHAPES[shape](ARCH_SPAN, rise);
  const arch = buildArch(curve, thickness, ARCH_BLOCKS);
  const best = bestThrust(arch);
  const minimum = archMinimum(shape, rise);
  const view = fitView(
    { left: -ARCH_SPAN / 2 - thickness - 0.5, right: ARCH_SPAN / 2 + thickness + 0.5, bottom: -0.8, top: rise + thickness },
    archCanvas.width,
    archCanvas.height,
    0.05,
  );
  clear(archCtx, view);
  drawArch(archCtx, view, arch, best ? thrustPoints(arch, best.t) : null);
  // bestThrust widens its search far enough for any ring this page builds;
  // treat a missing line as far outside rather than fail.
  const margin = best ? best.margin : -Infinity;

  $('arch-sentence').textContent = archSentence({ shape, margin, minimum, span: ARCH_SPAN });
  $('r-arch-min').textContent = minimum === null
    ? 'more than 6 m'
    : minimum === 0
      ? `under ${formatLength(1e-4 * ARCH_SPAN)}`
      : `${formatLength(minimum)}, ${formatShare(minimum / ARCH_SPAN)} of the span`;
  const band = Math.max(0, 1 - 2 * margin);
  $('r-arch-margin').textContent = margin >= 0
    ? band < 0.001 ? 'its centre line alone' : band > 0.995 ? 'the whole ring, only just' : `the middle ${formatShare(band)} of the ring`
    : `none: ${best ? formatShare(-margin) : 'far'} of the thickness outside`;
  // H against the whole arch's weight; bestThrust measures it against half.
  $('r-arch-thrust').textContent = best ? `${formatTimes(best.thrustRatio / 2)} the arch's weight` : '';
  return { arch, best, minimum };
}

for (const id of ['arch-shape', 'arch-rise', 'arch-thickness']) {
  $(id).addEventListener('input', () => updateArch());
}

$('arch-from-chain').addEventListener('click', () => {
  const s = state.summary;
  const rise = Math.min(9, Math.max(1, Math.round((s.sag / s.span) * ARCH_SPAN * 10) / 10));
  $('arch-shape').value = 'catenary';
  $('arch-rise').value = String(rise);
  updateArch();
});

// The suspension bridge.

const BRIDGE_SPAN = 100;
const bridgeCanvas = $('bridge');
const bridgeCtx = bridgeCanvas.getContext('2d');

export function updateBridge() {
  const q = Number($('deck-share').value);
  const sag = Number($('cable-sag').value);
  $('deck-share-value').textContent = q === 0 ? 'none' : formatShare(q);
  $('cable-sag-value').textContent = `${formatLength(sag)}, ${formatShare(sag / BRIDGE_SPAN)} of the span`;
  const c = cable(BRIDGE_SPAN, sag, q);
  const catenaryY = catenaryThrough(BRIDGE_SPAN, sag);
  const parabolaY = parabolaThrough(BRIDGE_SPAN, sag);
  const toCatenary = gapTo(c, catenaryY);
  const toParabola = gapTo(c, parabolaY);
  const road = -sag - 0.04 * BRIDGE_SPAN;
  const view = fitView(
    { left: -0.6 * BRIDGE_SPAN, right: 0.6 * BRIDGE_SPAN, bottom: road - 0.08 * BRIDGE_SPAN, top: 0.05 * BRIDGE_SPAN },
    bridgeCanvas.width,
    bridgeCanvas.height,
    0.04,
  );
  clear(bridgeCtx, view);
  drawBridge(bridgeCtx, view, c, { catenaryY, parabolaY });
  $('bridge-sentence').textContent = bridgeSentence({ q, toCatenary, toParabola });
  // The solver matches a pure curve to well under a micrometre.
  const gap = (g, name) => (g < 1e-6 ? `none: the cable is the ${name}` : formatLength(g));
  $('r-bridge-cat').textContent = gap(toCatenary, 'catenary');
  $('r-bridge-par').textContent = gap(toParabola, 'parabola');
  $('r-bridge-h').textContent = `${formatTimes(c.H)} the weight of cable and road`;
  $('r-bridge-tower').textContent = `${formatTimes(c.towerPull)} that weight, ${angleText(c.towerAngle).replace('leaving the post', 'leaving the tower')}`;
  $('r-bridge-length').textContent = `${formatLength(c.length)}, ${formatShare(c.length / BRIDGE_SPAN - 1)} more than the span`;
  return { c, toCatenary, toParabola };
}

for (const id of ['deck-share', 'cable-sag']) {
  $(id).addEventListener('input', () => updateBridge());
}

changed({ redrop: true });
updateArch();
updateBridge();
requestAnimationFrame(frame);
