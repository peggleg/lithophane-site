import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {seasonalDesigns} from '../src/postcards.js';
import {cylinderCatalogue,cylinderCollections} from '../src/cylinder-catalogue.js';
import baseline from '../src/fixtures/cylinder-insects-baseline-2026-11-28.json' with {type:'json'};
import additions from '../src/fixtures/cylinder-insects-2026-11-28.json' with {type:'json'};
test('winged insect cylinder collection adds eight panoramas while preserving all previous pictures and mappings',()=>{
 assert.deepEqual(seasonalDesigns.slice(0,baseline.flat.length),baseline.flat);
 assert.deepEqual(cylinderCatalogue.slice(0,baseline.cylinders.length),baseline.cylinders);
 assert.deepEqual(cylinderCollections.slice(0,baseline.collections.length),baseline.collections);
 for(const [file,sha] of Object.entries(baseline.assets))assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),sha,file);
 assert.equal(new Set(cylinderCatalogue.map(d=>d.id)).size,cylinderCatalogue.length);
 assert.deepEqual(cylinderCollections.find(x=>x.id==='winged-garden'),{id:'winged-garden',name:'Butterflies, Dragonflies & Friends'});
 assert.equal(additions.length,8);assert.deepEqual(cylinderCatalogue.slice(baseline.cylinders.length,baseline.cylinders.length+additions.length),additions);
 const files=new Set();for(const d of additions){assert.equal(d.collection,'winged-garden');assert.equal(d.orientation,'landscape');assert.deepEqual([d.row,d.rows],[0,1]);assert.equal(d.seamMode,'periodic');assert.ok(fs.existsSync('src/assets/cylinders/'+d.asset));assert.ok(!files.has(d.asset));files.add(d.asset);}
});
