// The bit turning in its square.
import { TURN } from './shape.js';
import { share } from './drill.js';
import { DRILL, drawDrill } from './draw.js';
import { angleText, drillText, isEven } from './readout.js';
import { $, colours, player, surface } from './page.js';

const scene = surface($('drill'), DRILL);
const SPEED = TURN / 9;

let shape = null;
let part = 1;
let turned = 0;

export function showDrill() {
  drawDrill(scene, shape, turned, colours());
  $('drilled').value = String(Math.round((turned * 360) / TURN));
  $('drilled-value').textContent = angleText(turned);
  $('bored').textContent = drillText(shape, turned, part);
}

const turning = player($('bore'), ['Turn it', 'Stop'], () => {
  const from = turned < TURN ? turned : 0;
  return (seconds) => {
    turned = Math.min(TURN, from + seconds * SPEED);
    showDrill();
    return turned < TURN;
  };
});

export function setBit(next) {
  shape = next;
  const turns = isEven(shape);
  if (turns) {
    part = share(shape);
  } else {
    turning.stop();
    turned = 0;
    part = 1;
  }
  $('drilled').disabled = !turns;
  $('bore').disabled = !turns;
  showDrill();
}

$('drilled').addEventListener('input', () => {
  turning.stop();
  turned = ($('drilled').value * TURN) / 360;
  showDrill();
});
