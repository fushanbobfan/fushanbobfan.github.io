import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filmRect, heightAt, FRAME_PAD } from '../src/frame.js';

test('the film rectangle sits inside the padding', () => {
  const r = filmRect(360, 520);
  assert.deepEqual(r, {
    x: FRAME_PAD.left,
    y: FRAME_PAD.top,
    w: 360 - FRAME_PAD.left - FRAME_PAD.right,
    h: 520 - FRAME_PAD.top - FRAME_PAD.bottom,
  });
});

test('heights run from 0 at the top of the film to 1 at its foot, null outside', () => {
  const r = filmRect(360, 520);
  const mid = r.x + r.w / 2;
  assert.equal(heightAt(mid, r.y, 360, 520), 0);
  assert.equal(heightAt(mid, r.y + r.h, 360, 520), 1);
  assert.equal(heightAt(mid, r.y + r.h / 4, 360, 520), 0.25);
  assert.equal(heightAt(mid, r.y - 1, 360, 520), null);
  assert.equal(heightAt(mid, r.y + r.h + 1, 360, 520), null);
  // Beside the film, at a height inside it.
  assert.equal(heightAt(1, r.y + r.h / 2, 360, 520), null);
  assert.equal(heightAt(r.x + r.w + 1, r.y + r.h / 2, 360, 520), null);
});
