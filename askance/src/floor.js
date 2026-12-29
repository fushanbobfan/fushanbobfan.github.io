// The picture without a mirror, stretched out on the desk.
import { AWAY, endOf, framing, lengthOf } from './slant.js';
import { drawLying, lyingSheet } from './draw.js';
import { looking } from './view.js';
import { fitText, lyingText, sizeText } from './readout.js';
import { shrink } from './print.js';
import { $, colours, darkness, mark, onlooker, say, walkable, wayText } from './page.js';

const canvas = $('floor');
const viewer = { turn: 0, far: AWAY, high: 25 };
let shapes = [];
let sheet = null;
// Whether the picture on the desk has to be laid out again. The old one stays until then.
let stale = true;
let frame = 0;

const paper = document.createElement('canvas');
const ctx = paper.getContext('2d', { willReadFrequently: true });
const drawnFor = () => Number($('drawn').value);

const walking = walkable(canvas, viewer, [10, 70], () => change());
const show = onlooker(canvas, () => ({
  viewer,
  frame: framing(viewer, drawnFor(), looking, canvas.width, canvas.height),
  radius: 0,
  sheet,
  samples: 2,
  busy: walking(),
}));

function draw() {
  frame = 0;
  if (stale) {
    stale = false;
    sheet = lyingSheet(drawnFor());
    paper.width = sheet.width;
    paper.height = sheet.height;
    drawLying(ctx, shapes, drawnFor(), sheet, $('cut').checked, colours());
    sheet.data = ctx.getImageData(0, 0, sheet.width, sheet.height).data;
  }
  show();
}

function change(again = false) {
  stale ||= again;
  frame ||= requestAnimationFrame(draw);
  $('round').value = String(viewer.turn);
  $('eye').value = String(viewer.high);
  mark('round', wayText(viewer.turn));
  mark('eye', `${viewer.high} cm`);
  mark('drawn', `${drawnFor()} cm up`);
  say('lying', lyingText(viewer, drawnFor(), $('cut').checked));
  say('fits', fitText(shrink(drawnFor()), drawnFor()));
  say('size', sizeText(lengthOf(drawnFor()), endOf(drawnFor())));
}

// What the page to print needs to know.
export const lying = () => ({ high: drawnFor(), cut: $('cut').checked });

export function layOut(next) {
  shapes = next;
  change(true);
}

const stand = () => {
  viewer.turn = 0;
  viewer.high = drawnFor();
};

$('round').addEventListener('input', () => {
  viewer.turn = Number($('round').value);
  change();
});
$('eye').addEventListener('input', () => {
  viewer.high = Number($('eye').value);
  change();
});
$('drawn').addEventListener('input', () => {
  stand();
  change(true);
});
$('stand').addEventListener('click', () => {
  stand();
  change();
});
$('cut').addEventListener('change', () => change(true));
darkness?.addEventListener('change', () => change(true));
