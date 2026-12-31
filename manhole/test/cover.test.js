import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outline, regular, square } from '../src/shape.js';
import { HOLE, bestTry, halfway, longest, trial } from '../src/cover.js';

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const ways = Array.from({ length: 60 }, (_, i) => i * 0.0531);

// The longest line in a direction, measured on the drawn points.
function measured(shape, way) {
  const points = outline(shape, 0.01).map(([x, y]) => [x * Math.cos(way) + y * Math.sin(way), y * Math.cos(way) - x * Math.sin(way)]);
  let most = 0;
  for (let level = -0.75; level <= 0.75; level += 0.0025) {
    const hits = [];
    points.forEach(([x, y], i) => {
      const [u, v] = points[(i + 1) % points.length];
      if (y > level !== v > level) hits.push(x + ((level - y) / (v - y)) * (u - x));
    });
    if (hits.length > 1) most = Math.max(most, Math.max(...hits) - Math.min(...hits));
  }
  return most;
}

test('the longest line agrees with one measured on the drawing', () => {
  for (const shape of [regular(3), regular(5, 0.1), square()]) {
    for (const way of ways.slice(0, 20)) near(longest(shape, way), measured(shape, way), 0.005);
  }
});

test('no even cover falls in, however it is stood', () => {
  for (const shape of [regular(3), regular(7, 0.3), regular(3, 0.5)]) {
    for (const stood of ways) {
      const { cover, hole, falls } = trial(shape, stood, stood * 2.3);
      near(cover, 1);
      near(hole, HOLE);
      assert.equal(falls, false);
    }
  }
});

test('a square falls in along the diagonal, and not along a side', () => {
  assert.equal(trial(square(), 0, 0).falls, false);
  assert.equal(trial(square(), 0, Math.PI / 4).falls, true);
  assert.equal(trial(square(), Math.PI / 4, Math.PI / 4).falls, false);
  near(trial(square(), 0, Math.PI / 4).hole, HOLE * Math.SQRT2);
});

test('the best try finds the diagonal', () => {
  const { stood, way } = bestTry(square());
  assert.equal(trial(square(), stood, way).falls, true);
  near(trial(square(), stood, way).cover, 1);
  near(Math.abs(Math.sin(2 * way)), 1);
});

test('the longest line lies inside, centred where it is drawn', () => {
  for (const shape of [regular(3), regular(5, 0.2), square()]) {
    const points = outline(shape, 0.01);
    for (const way of ways) {
      const [x, y] = halfway(shape, way);
      const half = longest(shape, way) / 2 - 1e-3;
      for (const end of [-half, half]) {
        const [u, v] = [x + end * Math.cos(way), y + end * Math.sin(way)];
        const inside = points.every(([ax, ay], i) => {
          const [bx, by] = points[(i + 1) % points.length];
          return (bx - ax) * (v - ay) - (by - ay) * (u - ax) > -1e-3;
        });
        assert.ok(inside, `${way}`);
      }
    }
  }
});
