import { TURN, evenShape, reach, regular, square } from './shape.js';
import { bestTry } from './cover.js';
import { MOST, roll, swing, turnedFor } from './roll.js';
import { setBit, showDrill } from './bench.js';
import { ownTurns, setOwn, showOwn, whenOwnChanges } from './editor.js';
import { fromHash, toHash } from './link.js';
import { sheet } from './sheet.js';
import { COVER, ROLL, drawCover, drawRoll } from './draw.js';
import { angleText, coverText, rollText, shapeText, widthText } from './readout.js';
import { $, colours, drag, player, surface, whenLooksChange } from './page.js';

const street = surface($('cover'), COVER);
const yard = surface($('rollers'), ROLL);

let kind = '3';
let shape = regular(3);
let stood = 0;
let way = 0;
let turned = 0;

const slider = (id, value) => { $(id).value = String(value); };
const inDegrees = (angle) => Math.round((angle * 360) / TURN);

function showCover() {
  drawCover(street, shape, { stood, way }, colours());
  slider('stood', inDegrees(stood));
  slider('way', inDegrees(way));
  $('stood-value').textContent = widthText(shape, stood);
  $('way-value').textContent = angleText(way);
  $('falls').textContent = coverText(shape, stood, way);
}

function showRoll() {
  drawRoll(yard, shape, turned, colours());
  slider('turned', inDegrees(turned));
  $('turned-value').textContent = angleText(turned);
  $('plank').textContent = rollText(shape, turned);
}

function showAll() {
  $('taken').textContent = '';
  $('shape').textContent = shapeText(shape);
  $('round-value').textContent = kind === 'square' ? 'not for the square' : `${$('round').value}%`;
  $('round').disabled = kind === 'square';
  for (const button of $('shapes').children) button.setAttribute('aria-pressed', String(button.value === kind));
  showCover();
  showRoll();
}

function make() {
  const round = $('round').value / 200;
  if (kind === 'square') return square();
  return kind === 'own' ? evenShape(ownTurns(), round) : regular(Number(kind), round);
}

// The drill takes longest, so it waits until a corner is let go.
function choose({ more = false } = {}) {
  shape = make();
  if (!more) setBit(shape);
  showAll();
}

for (const [value, words] of [['3', '3 corners'], ['5', '5 corners'], ['7', '7 corners'], ['9', '9 corners'], ['square', 'A square'], ['own', 'Your own']]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = value;
  button.textContent = words;
  button.addEventListener('click', () => {
    kind = value;
    choose();
  });
  $('shapes').append(button);
}
$('round').addEventListener('input', () => choose());
whenOwnChanges((more) => {
  kind = 'own';
  choose({ more });
});

const within = (angle, round) => angle - round * Math.floor(angle / round);
$('stood').addEventListener('input', () => {
  stood = ($('stood').value * TURN) / 360;
  showCover();
});
$('way').addEventListener('input', () => {
  way = ($('way').value * TURN) / 360;
  showCover();
});
$('best').addEventListener('click', () => {
  ({ stood, way } = bestTry(shape));
  showCover();
});
drag($('cover'), COVER, ([x, y]) => {
  const overHole = x < 560;
  const { x: cx, y: cy } = overHole ? COVER.hole : COVER.face;
  if (Math.hypot(x - cx, y - cy) > 200) return null;
  const angle = ([px, py]) => Math.atan2(cy - py, px - cx);
  const start = angle([x, y]);
  const [stoodThen, wayThen] = [stood, way];
  return (spot) => {
    const by = angle(spot) - start;
    if (overHole) way = within(wayThen + by, Math.PI);
    else stood = within(stoodThen - by, TURN);
    showCover();
  };
}, { firm: true });

const rolling = player($('play'), ['Roll it to and fro', 'Stop'], () => {
  const from = turned;
  return (seconds) => {
    turned = swing(seconds, from);
    showRoll();
  };
});
$('turned').addEventListener('input', () => {
  rolling.stop();
  turned = Math.max(-MOST, Math.min(MOST, ($('turned').value * TURN) / 360));
  showRoll();
});
drag($('rollers'), ROLL, ([x]) => {
  rolling.stop();
  const then = roll(shape, turned).plank;
  return ([now]) => {
    turned = turnedFor(shape, then + (now - x) / ROLL.scale);
    showRoll();
  };
});

whenLooksChange(() => {
  showAll();
  showDrill();
  showOwn();
});

$('copy').addEventListener('click', async () => {
  history.replaceState(null, '', toHash({ kind, round: Number($('round').value), turns: ownTurns() }));
  try {
    await navigator.clipboard.writeText(location.href);
    $('taken').textContent = 'Copied.';
  } catch {
    $('taken').textContent = 'The link is in the address bar.';
  }
});
$('save').addEventListener('click', () => {
  const reaches = [-reach(shape, Math.PI), reach(shape, 0), -reach(shape, -Math.PI / 2), reach(shape, Math.PI / 2)];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([sheet(shape, reaches)], { type: 'image/svg+xml' }));
  link.download = 'manhole.svg';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

function open() {
  const said = fromHash(location.hash);
  if (!said) return;
  kind = said.kind;
  slider('round', said.round);
  if (said.turns) setOwn(said.turns);
}
addEventListener('hashchange', () => {
  open();
  choose();
});
open();
choose();
