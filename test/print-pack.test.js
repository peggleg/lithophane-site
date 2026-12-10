import test from 'node:test';
import assert from 'node:assert/strict';
import {makePanel, stlBytes, threeMfParts} from '../src/geometry.js';
import {printPackMetadata, printPackLicence, printPackFiles} from '../src/print-pack.js';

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

test('print pack metadata and licence describe the pack without a frame model', () => {
  const metadata = printPackMetadata({
    panel: {width: 20, height: 20, min: 1, max: 1, detail: 0.2},
    printer: 'a1-mini',
    frame: 'postcard',
    frameUrl: 'https://makerworld.com/en/@peggleg',
    createdAt: '2026-12-10T00:00:00.000Z',
  });
  assert.equal(metadata.pack, 'lithophane-print-pack');
  assert.equal(metadata.packVersion, 2);
  assert.equal(metadata.generator, 'lithophane');
  assert.equal(metadata.printer, 'a1-mini');
  assert.equal(metadata.frame, 'postcard');
  assert.equal(metadata.frameUrl, 'https://makerworld.com/en/@peggleg');
  assert.deepEqual(metadata.panel, {width: 20, height: 20, min: 1, max: 1, detail: 0.2});
  assert.match(metadata.createdAt, /^2026-12-10T00:00:00\.000Z$/);
  assert.deepEqual(metadata.files, ['lithophane-panel.stl', 'lithophane-panel.3mf', 'PRINT-GUIDE.txt', 'SETTINGS-RECIPE.json', 'LICENCE.txt']);
  assert.match(printPackLicence(), /separate MakerWorld/);
  assert.match(printPackLicence(), /source image is not included/);
  assert.match(printPackLicence(), /github\.com\/peggleg\/lithophane-site/);
});

test('print pack ZIP contains the panel files, guide, recipe, metadata and licence', () => {
  const mesh = makePanel({width: 20, height: 20, min: 1, max: 1, cols: 2, rows: 2, tones: new Float32Array(4), printer: 'a1-mini'});
  const metadata = printPackMetadata({
    panel: {width: 20, height: 20, min: 1, max: 1, detail: 0.2},
    printer: 'a1-mini',
    frame: 'postcard',
    frameUrl: 'https://makerworld.com/en/@peggleg',
    createdAt: '2026-12-10T00:00:00.000Z',
  });
  const files = unzip(printPackFiles({
    mesh,
    printer: 'a1-mini',
    guide: 'GUIDE',
    recipe: '{"format":"design-studio-recipe"}',
    metadata,
    licence: printPackLicence(),
  }));
  assert.deepEqual(Object.keys(files).sort(), ['LICENCE.txt', 'PRINT-GUIDE.txt', 'PRINT-PACK.json', 'SETTINGS-RECIPE.json', 'lithophane-panel.3mf', 'lithophane-panel.stl']);
  assert.equal(new TextDecoder().decode(files['PRINT-GUIDE.txt']), 'GUIDE');
  assert.equal(new TextDecoder().decode(files['SETTINGS-RECIPE.json']), '{"format":"design-studio-recipe"}');
  assert.equal(JSON.parse(new TextDecoder().decode(files['PRINT-PACK.json'])).packVersion, 2);
  assert.deepEqual(Buffer.from(files['lithophane-panel.stl']), Buffer.from(stlBytes(mesh)));
  assert.deepEqual(Buffer.from(files['lithophane-panel.3mf']), Buffer.concat(threeMfParts(mesh, undefined, 'a1-mini').map(chunk => Buffer.from(chunk))));
  assert.doesNotMatch(JSON.stringify(metadata), /photo\.png|photo-|<img/i);
});
