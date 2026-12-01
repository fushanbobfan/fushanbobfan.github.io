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

test('the spin share scales the gyroscopic terms linearly', () => {
  const at = (gyro) => withChange({ gyro });
  const [b0, b1, b2] = [at(0), at(1), at(2)];
  for (const [name, i, j] of [['C1', 0, 1], ['C1', 1, 0], ['K2', 0, 1], ['K2', 1, 1]]) {
    const d1 = b1[name][i][j] - b0[name][i][j];
    const d2 = b2[name][i][j] - b1[name][i][j];
    assert.ok(Math.abs(d1) > 1e-6, `${name}[${i}][${j}] depends on spin`);
    assert.ok(Math.abs(d2 - d1) < 1e-12, `${name}[${i}][${j}]`);
  }
  assert.deepEqual(b2.M, b0.M, 'spin leaves the mass matrix alone');
});

test('little spin gives a band whose top lies past 15 m/s but inside the search', () => {
  const r = stableRange(withChange({ gyro: 0.1 }));
  assert.ok(Math.abs(r.capsize - 19.0504) < 1e-3, `${r.capsize}`);
});
