import test from 'node:test';
import assert from 'node:assert/strict';
import init from 'manifold-3d/manifold';
import {CALIBRATION_BANDS, CALIBRATION_SLOTS, calibrationParts, buildCalibration} from '../src/calibration.js';

const module = await init();
module.setup();

function unzip(chunks) {
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const view = new DataView(bytes.buffer), files = {};
  for (let i = 0; view.getUint32(i, true) === 0x04034b50;) {
    const size = view.getUint32(i + 18, true), nameLength = view.getUint16(i + 26, true), extraLength = view.getUint16(i + 28, true), start = i + 30 + nameLength + extraLength;
    files[new TextDecoder().decode(bytes.slice(i + 30, i + 30 + nameLength))] = bytes.slice(start, start + size);
    i = start + size;
  }
  return files;
}

function bounds(mesh) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.vertices.length; i += 3) for (let axis = 0; axis < 3; axis += 1) {
    min[axis] = Math.min(min[axis], mesh.vertices[i + axis]);
    max[axis] = Math.max(max[axis], mesh.vertices[i + axis]);
  }
  return max.map((value, axis) => +(value - min[axis]).toFixed(3));
}

function closed(mesh) {
  const edges = new Map();
  for (let i = 0; i < mesh.faces.length; i += 3) for (let side = 0; side < 3; side += 1) {
    const a = mesh.faces[i + side], b = mesh.faces[i + (side + 1) % 3], key = `${Math.min(a, b)}:${Math.max(a, b)}`;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  assert.ok([...edges.values()].every(count => count === 2), 'closed mesh');
}

test('calibration pack has the documented bands, slots, dimensions and guide', () => {
  assert.equal(CALIBRATION_BANDS.length, 8);
  assert.deepEqual(CALIBRATION_BANDS.map(band => band.thickness), ['3.00', '2.69', '2.37', '2.06', '1.74', '1.43', '1.11', '0.80']);
  assert.deepEqual(CALIBRATION_SLOTS, ['3.0', '3.1', '3.2', '3.3', '3.4', '3.5']);
  const {parts, guide} = calibrationParts(module, 'a1-mini');
  assert.deepEqual(parts.map(part => part.name), ['light-ladder', 'clearance-ladder', 'clearance-tab']);
  assert.deepEqual(bounds(parts[0].mesh), [120, 80, 3]);
  assert.deepEqual(bounds(parts[1].mesh), [100, 60, 6]);
  assert.deepEqual(bounds(parts[2].mesh), [30, 10, 3]);
  for (const part of parts) closed(part.mesh);
  assert.match(guide, /3\.00 mm/);
  assert.match(guide, /0\.80 mm/);
  assert.match(guide, /3\.5 mm/);
  assert.match(guide, /A1 mini/);
  assert.match(guide, /not a frame specification or load rating/);
});

test('ZIP contains three STLs, the guide and print settings for both printers', () => {
  for (const printer of ['a1-mini', '256']) {
    const files = unzip(buildCalibration(module, printer));
    assert.deepEqual(Object.keys(files).sort(), ['CALIBRATION-GUIDE.txt', 'PRINT-SETTINGS.json', 'clearance-ladder.stl', 'clearance-tab.stl', 'light-ladder.stl']);
    assert.match(new TextDecoder().decode(files['CALIBRATION-GUIDE.txt']), printer === '256' ? /Bambu A1/ : /A1 mini/);
  }
});
