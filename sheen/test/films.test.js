import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILMS, filmOf } from '../src/films.js';
import { fringeWavelengths, reflectance, peakReflectance, cancelsCompletely } from '../src/optics.js';
import { filmColour } from '../src/colour.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('filmOf keeps the media and sets the index', () => {
  assert.deepEqual(filmOf('oil', 1.5), { above: 1, film: 1.5, below: 1.33 });
  assert.throws(() => filmOf('glue', 1.4), RangeError);
});

test('oil on water: the front reflection is turned over, the back one is not, and they are unequal', () => {
  const f = fringeWavelengths(FILMS.oil, 0, 200);
  assert.equal(f.flipped, true);
  assert.equal(f.complete, false);
  // With no oil at all, the water's own 2% reflection is left.
  close(reflectance(FILMS.oil, 0, 0, 550), ((1 - 1.33) / 2.33) ** 2, 1e-12);
  // Oil reflects less at its brightest than a soap film does.
  assert.ok(peakReflectance(FILMS.oil, 0) < peakReflectance(FILMS.soap, 0));
});

test('a quarter-wave coating on glass cuts green reflection from 4.3% to 1.3%', () => {
  const glass = ((1 - 1.52) / 2.52) ** 2;
  close(reflectance(FILMS.coating, 0, 0, 550), glass, 1e-12);
  close(glass, 0.0426, 1e-4);
  const quarter = 550 / (4 * 1.38);
  close(reflectance(FILMS.coating, 0, quarter, 550), 0.0126, 1e-4);
  // The textbook quarter-wave result ((n0 n2 - n1^2) / (n0 n2 + n1^2))^2.
  close(reflectance(FILMS.coating, 0, quarter, 550), ((1.52 - 1.38 ** 2) / (1.52 + 1.38 ** 2)) ** 2, 1e-12);
  const f = fringeWavelengths(FILMS.coating, 0, quarter);
  assert.equal(f.flipped, false);
  assert.equal(cancelsCompletely(FILMS.coating, 0), false);
  close(f.dark[0], 550, 1e-9);
});

test('the coated lens glints purple: less green than red or blue', () => {
  const [r, g, b] = filmColour(FILMS.coating, 0, 550 / (4 * 1.38)).linear;
  assert.ok(g < r && g < b);
});
