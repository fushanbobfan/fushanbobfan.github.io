import { test } from 'node:test';
import assert from 'node:assert/strict';
import { regular, square } from '../src/shape.js';
import { coverText, drillText, rollText, shapeText, widthText } from '../src/readout.js';

test('the shape is described by its width, edge and area', () => {
  assert.equal(shapeText(regular(3)), 'This one is 60 cm wide whichever way you measure. Its edge is 188.5 cm long and it covers 2537 cm², 10% less than a circle as wide.');
  assert.equal(shapeText(regular(3, 0.5)), 'This one is 60 cm wide whichever way you measure. Its edge is 188.5 cm long and it covers 2827 cm².');
  assert.equal(shapeText(square()), 'The square is 60 cm wide along a side and 84.9 cm along a diagonal. Its edge is 240.0 cm long and it covers 3600 cm².');
});

test('the cover falls in or not', () => {
  assert.match(coverText(regular(5), 1, 2), /^It cannot fall in\. .*60\.0 cm wide, .*57\.0 cm long/);
  assert.match(coverText(square(), 0, Math.PI / 4), /^It falls in\. .*60\.0 cm wide, .*80\.6 cm long/);
  assert.match(coverText(square(), 0, 0), /^It does not fall in this way\./);
});

test('the plank is level or not', () => {
  assert.equal(rollText(regular(3), 0.7), 'The plank is 60.0 cm up, as it is all the way.');
  assert.match(rollText(square(), Math.PI / 4), /^The plank is 84\.9 cm up\. .* 24\.9 cm every quarter turn/);
  assert.equal(widthText(square(), Math.PI / 4), '45°, 84.9 cm wide');
});

test('the drill cuts until each corner has taken the place of the next', () => {
  assert.match(drillText(regular(3), 2, 0.98769), /^Turned 115°, and still cutting/);
  assert.match(drillText(regular(3), 2.1, 0.98769), /^Turned 120°\. After 120° there is nothing more to cut: 98\.8% .* 78\.5%/);
  assert.match(drillText(regular(5), 1.3, 0.88), /After 72°/);
  assert.match(drillText(regular(7), 0.89, 0.82), /^Turned 51°, and still cutting/);
  assert.match(drillText(regular(7), 0.91, 0.82), /^Turned 52°\. After 52°/);
  assert.match(drillText(regular(5, 0.5), 1, Math.PI / 4), /^A round bit cuts 78\.5% of the square/);
  assert.match(drillText(square(), 0, 1), /cannot turn/);
});
