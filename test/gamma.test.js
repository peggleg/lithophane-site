import test from 'node:test';
import assert from 'node:assert/strict';
import {adjustedTone, paintBacklight} from '../src/image-processing.js';
import {gammaCylinderTones, cylinderClipFractions} from '../src/cylinder-tone-adjustment.js';
import {periodicTones, seamMetrics} from '../src/cylinder-texture.js';
import {cylinderDefaults, cylinderSettings} from '../src/cylinder-settings.js';

test('midtone gamma is neutral at 0, preserves endpoints and moves midtones', () => {
  for (const channel of [0, 64, 128, 200, 255]) assert.equal(adjustedTone(channel, channel, channel, {gamma: 0}), adjustedTone(channel, channel, channel));
  for (const gamma of [-100, -50, 50, 100]) {
    assert.equal(adjustedTone(0, 0, 0, {gamma}), 0);
    assert.equal(adjustedTone(255, 255, 255, {gamma}), 255);
  }
  assert.ok(adjustedTone(128, 128, 128, {gamma: 50}) > adjustedTone(128, 128, 128, {gamma: 0}));
  assert.ok(adjustedTone(128, 128, 128, {gamma: -50}) < adjustedTone(128, 128, 128, {gamma: 0}));
  assert.equal(adjustedTone(255, 255, 255, {gamma: 50, invert: true}), 0);
  assert.equal(adjustedTone(0, 0, 0, {gamma: -50, invert: true}), 255);
});

test('preview clipping fractions count pixels pushed to the thickness limits', () => {
  const pixels = {data: new Uint8ClampedArray(8)};
  pixels.data.set([0, 0, 0, 255, 255, 255, 255, 255]);
  const stats = paintBacklight(pixels, {gamma: 50}, 1, 4);
  assert.equal(stats.clipLowFraction, 0.5);
  assert.equal(stats.clipHighFraction, 0.5);
  assert.equal(pixels.data[3], 255);
  assert.equal(stats.meanThickness, 2.5);
});

test('cylinder gamma preserves the periodic seam and matches the flat tone order', () => {
  const width = 64, height = 8, source = Uint8Array.from({length: width * height}, (_, i) => (i * 13 + Math.floor(i / width) * 17) % 256);
  const seam = periodicTones(source, width, height, 0);
  const neutral = gammaCylinderTones(seam, 0);
  assert.strictEqual(neutral, seam);
  const bright = gammaCylinderTones(seam, 40);
  assert.ok(bright.reduce((sum, value) => sum + value, 0) > seam.reduce((sum, value) => sum + value, 0));
  assert.deepEqual(seamMetrics(bright, width, height), {maximum: 0, mean: 0});
  assert.equal(bright[0], bright[width - 1]);
  const clip = cylinderClipFractions(bright);
  assert.ok(clip.clipLowFraction >= 0 && clip.clipHighFraction >= 0);
  assert.equal(gammaCylinderTones(Uint8Array.from([0, 255]), 80)[0], 0);
  assert.equal(gammaCylinderTones(Uint8Array.from([0, 255]), 80)[1], 255);
  assert.throws(() => gammaCylinderTones(seam, 101));
});

test('cylinder settings default midtones to neutral and reject out-of-range values', () => {
  assert.equal(cylinderDefaults.gamma, 0);
  assert.equal(cylinderSettings({gamma: 35}).gamma, 35);
  assert.equal(cylinderSettings({gamma: -100}).gamma, -100);
  assert.throws(() => cylinderSettings({gamma: 101}));
  assert.throws(() => cylinderSettings({gamma: '35'}));
});
