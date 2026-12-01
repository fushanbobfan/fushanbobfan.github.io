import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BENCHMARK, stableRange } from '../src/bike.js';
import { BENCHMARK_PARAMS, bikeFromParams } from '../src/geometry.js';

const withChange = (change) => bikeFromParams({ ...BENCHMARK_PARAMS, ...change });

test('the benchmark parameters give the benchmark matrices', () => {
  const bike = bikeFromParams(BENCHMARK_PARAMS);
  for (const name of ['M', 'C1', 'K0', 'K2']) {
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        assert.ok(Math.abs(bike[name][i][j] - BENCHMARK[name][i][j]) < 1e-11, `${name}[${i}][${j}]`);
      }
    }
  }
});

test('the front assembly sits ahead of the steering axis on the benchmark bike', () => {
  assert.ok(bikeFromParams(BENCHMARK_PARAMS).frontOffset > 0);
});

test('without the gyroscopic effect the benchmark bike is self-stable at no speed', () => {
  assert.equal(stableRange(withChange({ gyro: 0 })), null);
});

test('more trail moves the self-stable band to higher speeds and widens it', () => {
  const base = stableRange(BENCHMARK);
  const more = stableRange(withChange({ trail: 0.12 }));
  assert.ok(more.weave > base.weave && more.capsize > base.capsize);
  assert.ok(more.capsize - more.weave > base.capsize - base.weave);
});

test('with no trail only a narrow band is left, and negative trail leaves none', () => {
  const none = stableRange(withChange({ trail: 0 }));
  assert.ok(none.capsize - none.weave < 0.25, `${none.weave}..${none.capsize}`);
  assert.equal(stableRange(withChange({ trail: -0.04 })), null);
});

test('doubling the wheels\' spin moves the band to lower speeds', () => {
  const r = stableRange(withChange({ gyro: 2 }));
  assert.ok(r.weave < 4 && r.capsize < 4.5, `${r.weave}..${r.capsize}`);
});
