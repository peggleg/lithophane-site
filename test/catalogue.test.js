import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {seasonalDesigns, artworkCell, sampleSize} from '../src/postcards.js';
import {cylinderCatalogue, cylinderCollections} from '../src/cylinder-catalogue.js';
import {sampleCollections} from '../src/sample-gallery.js';
import manifest from '../src/fixtures/catalogue-ids.json' with {type: 'json'};
import {addedDate} from '../src/cylinder-date.js';

const seasonalSource = fs.readFileSync('src/seasonal.js', 'utf8');
const imports = new Map([...seasonalSource.matchAll(/^import\s+(\w+)\s+from\s+'\.\/assets\/([^']+)';/gm)].map(match => [match[1], `src/assets/${match[2]}`]));
const atlasBlock = seasonalSource.match(/const atlases=\{([\s\S]*?)\};/);
assert.ok(atlasBlock, 'seasonal atlas map is present');
const atlases = new Map([...atlasBlock[1].matchAll(/'([^']+)':\s*(\w+)/g)].map(match => [match[1], match[2]]));
for (const [name] of imports) {
  if (new RegExp(`(?:^|[,{\\s])${name}(?=\\s*[,}])`).test(atlasBlock[1])) atlases.set(name, name);
}

test('flat catalogue is valid and stable', () => {
  const ids = new Set();
  for (const design of seasonalDesigns) {
    assert.ok(design.id && !ids.has(design.id), `duplicate flat id: ${design.id}`);
    ids.add(design.id);
    assert.ok(design.name && design.description, `incomplete flat design: ${design.id}`);
    assert.ok(['portrait', 'landscape'].includes(design.orientation), `orientation: ${design.id}`);
    assert.ok(Number.isInteger(design.column) && design.column >= 0, `column: ${design.id}`);
    assert.ok(Number.isInteger(design.row) && design.row >= 0, `row: ${design.id}`);
    const size = sampleSize(design);
    assert.ok(size.width > 0 && size.height > 0, `sample size: ${design.id}`);
    assert.equal(size.width > size.height, design.orientation === 'landscape', `sample orientation: ${design.id}`);
    const cell = artworkCell(design, 3000, 3000);
    assert.ok(cell.width > 0 && cell.height > 0 && cell.x >= 0 && cell.y >= 0, `cell: ${design.id}`);
    assert.ok(cell.x + cell.width <= 3000 + 1e-6 && cell.y + cell.height <= 3000 + 1e-6, `cell bounds: ${design.id}`);
    if (design.cropToPostcard) {
      assert.ok(Math.abs(cell.width / cell.height - size.width / size.height) < 1e-6, `postcard crop: ${design.id}`);
    }
    const variable = atlases.get(design.atlas);
    assert.ok(variable, `missing atlas mapping: ${design.id} -> ${design.atlas}`);
    const asset = imports.get(variable);
    assert.ok(asset && fs.existsSync(asset), `missing artwork: ${design.id} -> ${asset}`);
  }
  for (const id of manifest.flat) assert.ok(ids.has(id), `flat design removed: ${id}`);
  const collections = new Set(sampleCollections().map(collection => collection.name));
  for (const design of seasonalDesigns) assert.ok(collections.has(design.season), `missing collection: ${design.season}`);
  for (const collection of collections) assert.ok(seasonalDesigns.some(design => design.season === collection), `empty collection: ${collection}`);
});

test('cylinder catalogue is valid and stable', () => {
  const ids = new Set();
  for (const design of cylinderCatalogue) {
    assert.ok(design.id && !ids.has(design.id), `duplicate cylinder id: ${design.id}`);
    ids.add(design.id);
    assert.ok(design.name && design.asset, `incomplete cylinder: ${design.id}`);
    assert.equal(design.orientation, 'landscape', `cylinder orientation: ${design.id}`);
    assert.ok(Number.isInteger(design.row) && design.row >= 0, `cylinder row: ${design.id}`);
    assert.ok(Number.isInteger(design.rows) && design.rows > 0 && design.row < design.rows, `cylinder rows: ${design.id}`);
    assert.ok(cylinderCollections.some(collection => collection.id === design.collection), `cylinder collection: ${design.id}`);
    assert.ok(fs.existsSync(`src/assets/cylinders/${design.asset}`), `missing cylinder artwork: ${design.id}`);
    assert.ok(addedDate(design), `missing added date: ${design.id}`);
  }
  for (const id of manifest.cylinders) assert.ok(ids.has(id), `cylinder design removed: ${id}`);
});
