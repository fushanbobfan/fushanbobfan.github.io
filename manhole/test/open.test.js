import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byId } from './dom.js';

test('a page opened by a link shows its shape', async () => {
  location.hash = '#shape=7&round=40';
  await import('../src/main.js');
  assert.equal(byId.shapes.children.find((button) => button.attributes['aria-pressed'] === 'true').value, '7');
  assert.equal(byId['round-value'].textContent, '40%');
});
