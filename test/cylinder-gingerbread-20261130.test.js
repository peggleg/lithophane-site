import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cylinderCatalogue,cylinderCollections} from '../src/cylinder-catalogue.js';
test('gingerbread section preserves its first five and includes five more',()=>{
 assert.deepEqual(cylinderCollections.find(x=>x.id==='gingerbread'),{id:'gingerbread',name:'Gingerbread'});
 const designs=cylinderCatalogue.filter(x=>x.collection==='gingerbread');assert.ok(designs.length>=10);
 assert.deepEqual(designs.slice(0,5).map(d=>d.id),['gingerbread-bakers-village-2026-11-30','gingerbread-snowman-making-2026-11-30','gingerbread-toy-workshop-2026-11-30','gingerbread-ice-skating-2026-11-30','gingerbread-christmas-market-2026-11-30']);
 assert.equal(new Set(designs.map(x=>x.id)).size,designs.length);assert.equal(new Set(designs.map(x=>x.asset)).size,designs.length);
 for(const design of designs){assert.deepEqual([design.row,design.rows,design.orientation],[0,1,'landscape']);assert.ok(fs.existsSync('src/assets/cylinders/'+design.asset));}
});
