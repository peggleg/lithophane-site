import test from 'node:test';
import assert from 'node:assert/strict';
import {coverRect, photoSegmentAspect, photoPanoramaCanvas} from '../src/photo-panorama.js';

test('photo cover crop centres the source and matches the target aspect', () => {
  assert.deepEqual(coverRect(1200, 800, 300, 100), {sx: 0, sy: 200, sw: 1200, sh: 400});
  const tall = coverRect(800, 1200, 300, 100);
  assert.ok(Math.abs(tall.sy - 1400 / 3) < 1e-9 && tall.sx === 0 && tall.sw === 800 && Math.abs(tall.sh - 800 / 3) < 1e-9);
  assert.deepEqual(coverRect(900, 900, 100, 100), {sx: 0, sy: 0, sw: 900, sh: 900});
  assert.deepEqual(coverRect(1000, 500, 250, 500), {sx: 375, sy: 0, sw: 250, sh: 500});
});

test('photo segments use the canonical 3:1 panorama aspect at every render size', () => {
  assert.equal(photoSegmentAspect(1, 'crop'), 3);
  assert.equal(photoSegmentAspect(1, 'mirror'), 1.5);
  assert.equal(photoSegmentAspect(2, 'crop'), 1.5);
  assert.equal(photoSegmentAspect(4, 'mirror'), 0.375);
  assert.throws(() => photoSegmentAspect(0, 'crop'));
  assert.throws(() => photoSegmentAspect(5, 'crop'));
  assert.throws(() => photoSegmentAspect(1, 'stretch'));
});

test('photo cover crop rejects invalid dimensions', () => {
  assert.throws(() => coverRect(0, 100, 100, 100));
  assert.throws(() => coverRect(100, 100, 0, 100));
  assert.throws(() => coverRect(100, NaN, 100, 100));
});

test('photo adjustments resize, stretch and zoom each segment without changing defaults', () => {
  const originalDocument = globalThis.document;
  const render = (images, wrap, adjustments) => {
    const calls = [], transforms = [];
    globalThis.document = {createElement: () => recordingCanvas(calls, transforms)};
    photoPanoramaCanvas(images, 900, 300, wrap, adjustments);
    return {calls, transforms};
  };
  try {
    const image = [{width: 1200, height: 800}];
    const stretched = render(image, 'crop', [{mode: 'stretch'}]);
    assert.deepEqual(stretched.calls[0].slice(1, 5), [0, 0, 1200, 800]);
    assert.deepEqual(stretched.calls[0].slice(5), [0, 0, 900, 300]);
    const zoomed = render(image, 'crop', [{mode: 'fill', scale: 200, panx: 0, pany: 0}]);
    assert.deepEqual(zoomed.calls[0].slice(1, 5), [0, 0, 600, 200]);
    assert.deepEqual(zoomed.calls[0].slice(5), [0, 0, 900, 300]);
    const shrunk = render(image, 'crop', [{mode: 'custom', scale: 25, panx: 50, pany: 50}]);
    assert.ok(shrunk.calls.some(args => {
      const [, , sw, sh, dx, dy, dw, dh] = args.slice(1);
      return sw === 1 && sh === 1 && dx === 0 && dy === 0 && dw === 337.5 && dh === 75;
    }), 'shrunken segment edge-fills its corners instead of leaving blanks');
    const mirrored = render(image, 'mirror', [{mode: 'custom', scale: 50}]);
    assert.ok(mirrored.transforms.some(([name, x]) => name === 'scale' && x === -1), 'mirror resize stays symmetric');
    assert.throws(() => render(image, 'crop', [{mode: 'bogus'}]));
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

function recordingCanvas(calls, transforms) {
  const ctx = {
    drawImage(...args) { calls.push(args); },
    save() { transforms.push(['save']); },
    restore() { transforms.push(['restore']); },
    translate(...args) { transforms.push(['translate', ...args]); },
    scale(...args) { transforms.push(['scale', ...args]); },
  };
  return {width: 0, height: 0, getContext: () => ctx};
}

test('photo panorama builder crops the same source region at preview and mesh sizes', () => {
  const sizes = [[800, 1200], [1500, 500], [900, 900], [2000, 700]];
  const originalDocument = globalThis.document;
  try {
    for (const wrap of ['crop', 'mirror']) {
      for (let count = 1; count <= 4; count++) {
        const images = sizes.slice(0, count).map(([width, height]) => ({width, height}));
        const renders = [[1536, 512], [512, 274]].map(([width, height]) => {
          const calls = [], transforms = [];
          globalThis.document = {createElement: () => recordingCanvas(calls, transforms)};
          photoPanoramaCanvas(images, width, height, wrap);
          return {calls, transforms};
        });
        const [preview, grid] = renders;
        assert.equal(preview.calls.length, wrap === 'mirror' ? count * 2 : count);
        assert.deepEqual(
          preview.calls.map(args => args.slice(1, 5)),
          grid.calls.map(args => args.slice(1, 5)),
          `${wrap} x${count}: source rectangles must match across sizes`,
        );
        assert.notEqual(preview.calls[0].slice(6), grid.calls[0].slice(6));
        if (wrap === 'mirror') {
          assert.equal(preview.transforms.filter(([name]) => name === 'scale').length, count);
          assert.ok(preview.transforms.some(([name, x, y]) => name === 'scale' && x === -1 && y === 1));
          for (let i = 1; i < preview.calls.length; i += 2) assert.deepEqual(preview.calls[i].slice(1, 5), preview.calls[i - 1].slice(1, 5));
        } else {
          assert.equal(preview.transforms.some(([name]) => name === 'scale'), false);
        }
      }
    }
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
