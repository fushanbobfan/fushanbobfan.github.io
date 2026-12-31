// The corners of a shape of your own.
import { evenShape, evenTurns } from './shape.js';
import { pull, shuffle, star, turnsOf } from './own.js';
import { EDIT, drawOwn, offEdit, onEdit } from './draw.js';
import { ownText } from './readout.js';
import { $, colours, drag, surface } from './page.js';

const scene = surface($('own'), EDIT);
const NUDGE = 0.01;

let joints;
let centre;
let chosen = 0;
let changed = () => {};

const middle = () => {
  const [{ x, y }] = evenShape(turnsOf(joints)).arcs;
  return [joints[0][0] - x, joints[0][1] - y];
};

export const ownTurns = () => turnsOf(joints);

export function showOwn() {
  drawOwn(scene, evenShape(ownTurns()), joints, centre, chosen, colours());
  $('corner').max = String(joints.length);
  $('corner').value = String(chosen + 1);
  $('corner-value').textContent = `${chosen + 1} of ${joints.length}`;
  $('rods').textContent = ownText(joints.length);
}

export function setOwn(turns) {
  joints = star(turns);
  centre = middle();
  chosen = Math.min(chosen, joints.length - 1);
  showOwn();
}

// `tell` is called after every change, with whether more is about to follow.
export const whenOwnChanges = (tell) => { changed = tell; };

function move(spot, more) {
  joints = pull(joints, chosen, spot);
  if (!more) centre = middle();
  showOwn();
  changed(more);
}

drag($('own'), EDIT, (spot) => {
  const away = joints.map((joint) => {
    const [x, y] = onEdit(joint, centre);
    return Math.hypot(x - spot[0], y - spot[1]);
  });
  const nearest = away.indexOf(Math.min(...away));
  if (away[nearest] > 60) return null;
  chosen = nearest;
  showOwn();
  const [x, y] = offEdit(spot, centre);
  const [dx, dy] = [joints[chosen][0] - x, joints[chosen][1] - y];
  return (now) => {
    const [u, v] = offEdit(now, centre);
    move([u + dx, v + dy], true);
  };
}, { firm: true, end: () => move(joints[chosen], false) });

$('corner').addEventListener('input', () => {
  chosen = Number($('corner').value) - 1;
  showOwn();
});
for (const [id, x, y] of [['west', -1, 0], ['north', 0, 1], ['south', 0, -1], ['east', 1, 0]]) {
  $(id).addEventListener('click', () => move([joints[chosen][0] + x * NUDGE, joints[chosen][1] + y * NUDGE], false));
}
for (const count of [5, 7, 9]) {
  $(`start-${count}`).addEventListener('click', () => {
    setOwn(evenTurns(count));
    changed(false);
  });
}
$('shuffle').addEventListener('click', () => {
  setOwn(shuffle(ownTurns()));
  changed(false);
});

// To begin with, five corners with one pulled in.
const five = star(evenTurns(5));
setOwn(turnsOf(pull(five, 0, [five[0][0] + 0.12, five[0][1] + 0.1])));
