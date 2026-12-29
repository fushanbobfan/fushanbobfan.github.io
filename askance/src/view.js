// What an eye sees of the desk, found by following a line of sight for every pixel.
import { HIT, TALL, trace } from './optics.js';

const minus = (a, b) => a.map((c, i) => c - b[i]);
const dot = (a, b) => a.reduce((sum, c, i) => sum + c * b[i], 0);
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const unit = (a) => a.map((c) => c / Math.hypot(...a));

export const WHOLE = { aim: [0, -1.2, 0.3], across: 35.5 };
export const CLOSE = { aim: [0, -0.5, 3.4], across: 11 };

// An eye looking at `aim`, with `across` centimetres in the width of the picture at that distance.
export function looking(eye, { aim, across }, width, height) {
  const to = minus(aim, eye);
  const ahead = unit(to);
  const right = unit(cross(ahead, [0, 0, 1]));
  const up = cross(right, ahead);
  const scale = across / width / Math.hypot(...to);
  return {
    eye,
    // The direction of the pixel at (px, py), written to `dir`.
    towards: (px, py, dir = []) => {
      const i = (px - width / 2) * scale;
      const j = (height / 2 - py) * scale;
      for (let k = 0; k < 3; k++) dir[k] = ahead[k] + i * right[k] + j * up[k];
      return dir;
    },
    // Where a point in space shows up.
    place: (point) => {
      const d = minus(point, eye);
      const depth = dot(d, ahead) * scale;
      return [width / 2 + dot(d, right) / depth, height / 2 - dot(d, up) / depth];
    },
  };
}

// The desk is made of planks this wide, in two shades, one of them down the middle.
export const PLANK = 9;
export const plankAt = (desk, x) => desk[Math.abs(Math.floor(x / PLANK + 0.5)) % 2];

// The colour of the desk at a point, from a picture of the sheet.
export function lookup(sheet, x, y, desk, out) {
  const { data, width, height, dense } = sheet;
  const px = (x - sheet.left) * dense - 0.5;
  const py = (sheet.far - y) * dense - 0.5;
  if (!(px > -0.5 && py > -0.5 && px < width - 0.5 && py < height - 0.5)) {
    const plank = plankAt(desk, x);
    for (let c = 0; c < 3; c++) out[c] = plank[c];
    return;
  }
  const cx = Math.min(width - 1.001, Math.max(0, px));
  const cy = Math.min(height - 1.001, Math.max(0, py));
  const i = Math.floor(cx);
  const j = Math.floor(cy);
  const fx = cx - i;
  const fy = cy - j;
  const at = 4 * (j * width + i);
  const below = at + 4 * width;
  for (let c = 0; c < 3; c++) {
    out[c] = (data[at + c] * (1 - fx) + data[at + 4 + c] * fx) * (1 - fy) + (data[below + c] * (1 - fx) + data[below + 4 + c] * fx) * fy;
  }
}

// The part of the picture the mirror covers. The smear is squeezed there, so it takes more looking.
export function mirrorBox(camera, radius, width, height) {
  const box = [width, height, 0, 0];
  for (const z of [0, TALL]) {
    for (let a = 0; a < 2 * Math.PI; a += 0.1) {
      const [x, y] = camera.place([radius * Math.cos(a), radius * Math.sin(a), z]);
      box[0] = Math.min(box[0], Math.floor(x) - 2);
      box[1] = Math.min(box[1], Math.floor(y) - 2);
      box[2] = Math.max(box[2], Math.ceil(x) + 2);
      box[3] = Math.max(box[3], Math.ceil(y) + 2);
    }
  }
  return box;
}

const LID = [122, 134, 142];

export function render(image, camera, radius, sheet, { desk, wall }, samples = 3) {
  const { data, width, height } = image;
  const [x0, y0, x1, y1] = radius > 0 ? mirrorBox(camera, radius, width, height) : [0, 0, width, height];
  const nearby = radius > 0 ? (radius + 3) ** 2 : 0;
  const found = {};
  const dir = [0, 0, 0];
  const colour = [0, 0, 0];
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const n = px >= x0 && px <= x1 && py >= y0 && py <= y1 ? samples : 1;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < n * n; k++) {
        camera.towards(px + ((k % n) + 0.5) / n, py + (Math.floor(k / n) + 0.5) / n, dir);
        const { hit, x, y } = trace(camera.eye, dir, radius, found);
        const flat = hit === HIT.WALL ? wall : LID;
        let bright = 1;
        if (hit === HIT.SHEET || hit === HIT.MIRROR) {
          lookup(sheet, x, y, desk, colour);
          // Metal swallows a little light, and the paper is dimmer close to the mirror's foot.
          if (hit === HIT.MIRROR) bright = 0.9;
          else if (x * x + y * y < nearby) bright = 1 - 0.25 * Math.exp(-2 * (Math.sqrt(x * x + y * y) - radius));
        } else for (let c = 0; c < 3; c++) colour[c] = flat[c];
        r += colour[0] * bright;
        g += colour[1] * bright;
        b += colour[2] * bright;
      }
      const at = 4 * (py * width + px);
      data[at] = r / (n * n);
      data[at + 1] = g / (n * n);
      data[at + 2] = b / (n * n);
      data[at + 3] = 255;
    }
  }
  return image;
}
