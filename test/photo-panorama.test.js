import test from 'node:test';
import assert from 'node:assert/strict';
import {coverRect} from '../src/photo-panorama.js';

test('photo cover crop centres the source and matches the target aspect', () => {
  assert.deepEqual(coverRect(1200, 800, 300, 100), {sx: 0, sy: 200, sw: 1200, sh: 400});
  const tall = coverRect(800, 1200, 300, 100);
  assert.ok(Math.abs(tall.sy - 1400 / 3) < 1e-9 && tall.sx === 0 && tall.sw === 800 && Math.abs(tall.sh - 800 / 3) < 1e-9);
  assert.deepEqual(coverRect(900, 900, 100, 100), {sx: 0, sy: 0, sw: 900, sh: 900});
  assert.deepEqual(coverRect(1000, 500, 250, 500), {sx: 375, sy: 0, sw: 250, sh: 500});
});

test('photo cover crop rejects invalid dimensions', () => {
  assert.throws(() => coverRect(0, 100, 100, 100));
  assert.throws(() => coverRect(100, 100, 0, 100));
  assert.throws(() => coverRect(100, NaN, 100, 100));
});
