import { gear } from './gear.js';
import { couple, cycle, play } from './mesh.js';
import { GRAPH, SCENE, drawGraph, drawWheels, layout } from './draw.js';
import { speedText, summary, touchText } from './readout.js';
import { $, colours, drag, film, surface, whenLooksChange } from './page.js';

const SHAPES = [['curved', 'Curved'], ['wedge', 'Straight and pointed'], ['peg', 'Square pegs']];
const TEETH_PER_SECOND = 0.8;
const TURN = 2 * Math.PI;

const scene = surface($('wheels'), SCENE);
const graph = surface($('speed'), GRAPH);
let shape = 'curved';
let mesh = null;
let turns = null;
let turned = 0;
let stop = null;

const number = (id) => Number($(id).value);

function draw() {
  drawWheels(scene, { mesh, turned, turns }, colours());
  drawGraph(graph, { mesh, turned, turns }, colours());
  // Rounded down, so that the slider never shows the end of a turn, which is the start of the next.
  const degrees = Math.floor(((turned % TURN) * 3600) / TURN + 1e-6) / 10;
  $('turned').value = degrees.toFixed(1);
  $('turned-value').textContent = `${degrees.toFixed(1)}°`;
}

function set() {
  const apart = number('apart');
  mesh = couple(gear(number('left'), shape), gear(number('right'), shape), apart);
  turns = cycle(mesh);
  const found = summary(turns);
  const loose = Math.min(...turns.filter((_, n) => n % 10 === 0).map((turn) => play(mesh, turn.turned))) * mesh.right.pitch;
  $('left-value').textContent = `${number('left')}`;
  $('right-value').textContent = `${number('right')}`;
  $('apart-value').textContent = apart ? `${apart} mm` : 'not at all';
  $('runs').textContent = speedText(found);
  $('touch').textContent = touchText(mesh, found, loose);
  for (const button of $('shapes').children) button.setAttribute('aria-pressed', String(button.value === shape));
  draw();
}

// After as many turns as the right wheel has teeth, both wheels stand as they did at the start.
function turnTo(angle) {
  const all = TURN * mesh.right.teeth;
  turned = ((angle % all) + all) % all;
  draw();
}

function halt() {
  stop?.();
  stop = null;
  $('play').textContent = 'Turn the wheels';
}

for (const [value, words] of SHAPES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = value;
  button.textContent = words;
  button.addEventListener('click', () => {
    shape = value;
    set();
  });
  $('shapes').append(button);
}
for (const id of ['left', 'right', 'apart']) $(id).addEventListener('input', set);
$('turned').addEventListener('input', () => {
  halt();
  turnTo((Math.floor(turned / TURN) + number('turned') / 360) * TURN);
});
$('play').addEventListener('click', () => {
  if (stop) {
    halt();
    return;
  }
  let last = 0;
  stop = film((seconds) => {
    turnTo(turned + (seconds - last) * TEETH_PER_SECOND * mesh.left.step);
    last = seconds;
  });
  $('play').textContent = 'Stop';
});
drag($('wheels'), SCENE, ([x, y]) => {
  halt();
  const { x: cx, y: cy } = layout(mesh);
  let from = Math.atan2(cy - y, x - cx);
  return ([px, py]) => {
    const to = Math.atan2(cy - py, px - cx);
    // The short way round, also where the angle goes from 180° to -180°.
    turnTo(turned + Math.atan2(Math.sin(to - from), Math.cos(to - from)));
    from = to;
  };
});
whenLooksChange(draw);
halt();
set();
