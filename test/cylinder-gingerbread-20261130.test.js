import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cylinderCatalogue,cylinderCollections} from '../src/cylinder-catalogue.js';
test('gingerbread section has five independently loadable panoramas',()=>{
 assert.deepEqual(cylinderCollections.find(x=>x.id==='gingerbread'),{id:'gingerbread',name:'Gingerbread'});
 const designs=cylinderCatalogue.filter(x=>x.collection==='gingerbread');assert.equal(designs.length,5);
 assert.equal(new Set(designs.map(x=>x.id)).size,5);assert.equal(new Set(designs.map(x=>x.asset)).size,5);
 for(const design of designs){assert.deepEqual([design.row,design.rows,design.orientation],[0,1,'landscape']);assert.ok(fs.existsSync('src/assets/cylinders/'+design.asset));}
});
