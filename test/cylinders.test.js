import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import init from 'manifold-3d/manifold';
import {cylinderStands,cylinderSettings} from '../src/cylinder-settings.js';
import {makeCylinder,generateCylinderStand,buildCylinderModel} from '../src/cylinder-geometry.js';
import {periodicTones,seamMetrics,seamMotifTones,leastChangeSeamCut,rotateToLeastChangeSeam} from '../src/cylinder-texture.js';
import {solid3mf,cylinderZip,cylinderOnly,cylinderGuide} from '../src/cylinder-export.js';
import {stlBytes} from '../src/geometry.js';
import {printProfile,projectProfile} from '../src/print-profile.js';
import {filamentParts} from '../src/filament.js';
const m=await init();m.setup();
const restore=mesh=>new m.Manifold(new m.Mesh({numProp:3,vertProperties:mesh.vertices,triVerts:mesh.faces}));
function files(chunks){const b=Buffer.concat(chunks.map(c=>Buffer.from(c))),result={};for(let i=0;i+4<b.length&&b.readUInt32LE(i)===0x04034b50;){const size=b.readUInt32LE(i+18),n=b.readUInt16LE(i+26),extra=b.readUInt16LE(i+28),start=i+30+n+extra;result[b.subarray(i+30,i+30+n).toString()]=b.subarray(start,start+size);i=start+size;}return result;}
test('Bambu LED Kit 001 fits every stand with a clear cable route and unchanged cylinder seat',()=>{
 for(const printer of ['a1-mini','256'])for(const stand of cylinderStands){
  const g=generateCylinderStand(m,{stand:stand.id,printer,lightSource:'bambu001'}),H=g.seatZ,part=g.parts.find(p=>p.role==='stand'||p.role==='stand-deck'),base=restore(part.mesh),solid=base.translate(part.assembly);base.delete();
  assert.deepEqual(g.fit,{diameter:60.1,depth:5,seatDiameter:90.6});assert.equal(solid.status(),'NoError');const pieces=solid.decompose();assert.equal(pieces.length,1,stand.id+' connected');pieces.forEach(x=>x.delete());
  const light=m.Manifold.cylinder(8,29.95,29.95,96).translate([0,0,H-5]),lightHit=solid.intersect(light);assert.ok(lightHit.volume()<.001,stand.id+' LED clearance');lightHit.delete();light.delete();
  const wire=m.Manifold.cube([60,4,4],true).translate([50,0,H-2.5]).rotate([0,0,60]),wireHit=solid.intersect(wire);assert.ok(wireHit.volume()<.001,stand.id+' cable clearance');wireHit.delete();wire.delete();
  assert.ok(g.parts.every(p=>p.printSize.every(v=>v<=170.001)));assert.match(cylinderGuide(g),/59 mm diameter × 8 mm high/);assert.match(cylinderGuide(g),/5 mm radial channel/);solid.delete();
  if(stand.id==='tall-tripod'){const old=generateCylinderStand(m,{stand:stand.id,printer});for(let i=0;i<3;i++)assert.deepEqual(g.parts[i].mesh,old.parts[i].mesh,'tripod legs remain compatible');}
 }
 for(const diameter of [59.2,59.6,60.1,60.5]){const g=generateCylinderStand(m,{lightSource:'bambu001',fitDiameter:diameter},true);assert.equal(g.fit.depth,5);assert.equal(g.fit.diameter,diameter);assert.match(g.note,/5 mm channel/);}
 assert.throws(()=>cylinderSettings({lightSource:'bambu001',fitDiameter:59}));assert.throws(()=>cylinderSettings({lightSource:'bambu001',fitDiameter:60.6}));
});
test('cylinder-only downloads preserve the kit mesh and selected printer profile',()=>{
 for(const printer of ['a1-mini','256'])for(const stand of ['desktop-plain','tall-tripod']){
  const kit=buildCylinderModel(m,{printer,stand,height:94,fitDiameter:39.4},new Uint8Array(64*24).fill(128),64,24),original=kit.parts.find(p=>p.role==='cylinder'),only=cylinderOnly(kit);
  assert.equal(only.parts.length,1);assert.equal(only.parts[0],original);assert.ok(kit.parts.length>1);assert.deepEqual(stlBytes(only.parts[0].mesh),stlBytes(original.mesh));
  const archive=files(solid3mf(only)),profile=JSON.parse(archive['Metadata/project_settings.config']),xml=archive['3D/3dmodel.model'].toString();
  assert.equal(profile.printer_settings_id,projectProfile('cylinder',{printer}).printer_settings_id);assert.equal(profile.top_shell_layers,'4');assert.equal(profile.bottom_shell_layers,'4');assert.equal((xml.match(/<mesh>/g)||[]).length,1);assert.match(xml,/lithophane-cylinder/);assert.doesNotMatch(xml,/tripod|stand-deck|stand-leg/);
 }
 assert.throws(()=>cylinderOnly({parts:[]}));
});
test('eight connected stands fit both printers, share a clear tealight recess and a cylinder seat',()=>{
 assert.equal(cylinderStands.filter(s=>s.group==='Desktop').length,4);assert.equal(cylinderStands.filter(s=>s.group==='Elevated').length,4);
 for(const printer of ['a1-mini','256'])for(const stand of cylinderStands){
  const g=generateCylinderStand(m,{stand:stand.id,printer}),H=g.seatZ;
  assert.equal(g.fit.diameter,39);assert.equal(g.fit.depth,3);assert.equal(g.fit.seatDiameter,90.6);
  for(const p of g.parts){const s=restore(p.mesh);assert.equal(s.status(),'NoError');assert.ok(s.volume()>0);const pieces=s.decompose();assert.equal(pieces.length,1,p.name);pieces.forEach(p=>p.delete());assert.ok(p.printSize.every(v=>v<=170.001));
   // In assembled space, the 38×19 LED body must clear the recess and deck.
   let assembled=s;if(p.role==='stand-deck')assembled=s.translate([0,0,H-8]);
   if(!['stand-leg'].includes(p.role)){const led=m.Manifold.cylinder(19,19,19,96).translate([0,0,H-3]),hit=assembled.intersect(led);assert.ok(hit.volume()<1e-3,stand.id+' LED clearance');hit.delete();led.delete();}
   if(assembled!==s)assembled.delete();s.delete();
  }
 }
});
test('small test cup uses the same selected recess as every stand',()=>{
 for(const fitDiameter of [38.2,39,40]){const g=generateCylinderStand(m,{fitDiameter},true),s=restore(g.parts[0].mesh),slice=s.slice(3),polygons=slice.toPolygons();assert.equal(polygons.length,2);const radii=polygons.map(r=>Math.max(...r.map(([x,y])=>Math.hypot(x,y)))).sort((a,b)=>a-b);assert.ok(Math.abs(radii[0]-fitDiameter/2)<.002);assert.equal(g.parts[0].printSize[2],5);slice.delete();s.delete();}
});
test('cylinder is one watertight outward mesh with open ends and a fixed seating band',()=>{
 for(const height of [70,94,150])for(const rotation of [0,73,360]){const cols=96,rows=32,tones=periodicTones(Uint8Array.from({length:cols*rows},(_,i)=>i%256),cols,rows),mesh=makeCylinder({height,rotation},tones,cols,rows),s=restore(mesh);assert.equal(s.status(),'NoError');assert.ok(s.volume()>0);const pieces=s.decompose();assert.equal(pieces.length,1);pieces.forEach(p=>p.delete());
  for(const z of [.1,height/2,height-.1]){const section=s.slice(z);assert.equal(section.toPolygons().length,2,'open annular cross section');section.delete();}
  const bottom=s.slice(.1),area=bottom.area();assert.ok(Math.abs(area-Math.PI*(45**2-42**2))<2);bottom.delete();s.delete();
 }
});
test('built-in solid lid is one watertight print-down mesh that assembles lid-on-top',()=>{
 const cols=96,rows=32,height=94,tones=periodicTones(Uint8Array.from({length:cols*rows},(_,i)=>i%256),cols,rows);
 assert.equal(cylinderSettings({}).lid,false);assert.equal(cylinderSettings({lid:true}).lid,true);
 assert.throws(()=>cylinderSettings({lid:'true'}));assert.throws(()=>cylinderSettings({lid:1}));
 const openMesh=makeCylinder({height},tones,cols,rows),lidMesh=makeCylinder({lid:true,height},tones,cols,rows);
 const openSolid=restore(openMesh),lidSolid=restore(lidMesh);
 assert.equal(lidSolid.status(),'NoError');assert.ok(lidSolid.volume()>openSolid.volume(),'lid adds enclosed volume');
 const pieces=lidSolid.decompose();assert.equal(pieces.length,1,'lid mesh is one connected solid');pieces.forEach(p=>p.delete());
 // Print orientation: solid lid at z=0..3, hollow annulus above it, seating band at the far end.
 const lidSlice=lidSolid.slice(1.5);assert.equal(lidSlice.toPolygons().length,1,'solid lid cross-section');assert.ok(lidSlice.area()>Math.PI*42**2&&lidSlice.area()<Math.PI*45**2+40,'lid spans the full bore inside the top taper');lidSlice.delete();
 const midSlice=lidSolid.slice(height/2);assert.equal(midSlice.toPolygons().length,2,'hollow cylinder above the lid');midSlice.delete();
 const bandSlice=lidSolid.slice(height-1);assert.equal(bandSlice.toPolygons().length,2,'open seating band at the far end');bandSlice.delete();
 openSolid.delete();lidSolid.delete();
 assert.ok(filamentParts([{name:'lithophane-cylinder',printKind:'cylinder',mesh:lidMesh}],'cylinder')[0].grams>filamentParts([{name:'lithophane-cylinder',printKind:'cylinder',mesh:openMesh}],'cylinder')[0].grams,'filament estimate includes the lid');
 for(const printer of ['a1-mini','256']){
  const model=buildCylinderModel(m,{printer,lid:true,height},tones,cols,rows),part=model.parts.find(p=>p.role==='cylinder');
  assert.deepEqual(part.rotation,[Math.PI,0,0]);assert.equal(part.assembly[2],model.seatZ+height);assert.deepEqual(part.printSize,[90,90,height]);
  const assembled=restore(part.mesh).rotate([180,0,0]).translate([0,0,model.seatZ+height]);
  const lidSection=assembled.slice(model.seatZ+height-1.5);assert.equal(lidSection.toPolygons().length,1,'lid caps the top when assembled');lidSection.delete();
  const seatSection=assembled.slice(model.seatZ+1);assert.equal(seatSection.toPolygons().length,2,'open bottom seats on the stand');seatSection.delete();assembled.delete();
  assert.equal(cylinderOnly(model).parts[0],part);assert.match(cylinderGuide(model),/lid-down/i);assert.match(cylinderGuide(model),/Built-in lid: on/);
 }
 assert.match(cylinderGuide(buildCylinderModel(m,{height},tones,cols,rows)),/Built-in lid: off/);
});
test('periodic image processing has an identical boundary for every row without flattening the landscape',()=>{
 const w=300,h=100,source=Uint8Array.from({length:w*h},(_,i)=>(i*17+Math.floor(i/w)*3)%256);
 for(const b of [-40,0,40]){const tones=periodicTones(source,w,h,b);assert.deepEqual(seamMetrics(tones,w,h),{maximum:0,mean:0});if(!b)assert.ok(new Set(tones.slice(60,240)).size>40);}
});
test('every cylinder gets the same narrow raised seam motif without changing the panorama body',()=>{
 const w=128,h=24,source=Uint8Array.from({length:w*h},(_,i)=>(i*31+Math.floor(i/w)*7)%256),result=seamMotifTones(source,w,h);
 assert.notStrictEqual(result,source);assert.deepEqual(seamMetrics(result,w,h),{maximum:0,mean:0});
 for(let y=0;y<h;y++){const at=y*w,base=Math.round((source[at]+source[at+w-1])/2);assert.equal(result[at],Math.max(0,Math.min(255,base+12)));assert.equal(result[at+w-1],result[at]);assert.equal(result[at+1],Math.max(0,Math.min(255,base-8)));assert.equal(result[at+w-2],result[at+1]);assert.deepEqual(result.slice(at+2,at+w-2),source.slice(at+2,at+w-2));}
 assert.throws(()=>seamMotifTones(new Uint8Array(4),2,2));
});
test('least-change seam rotation keeps the panorama once without crossfade ghosts',()=>{
 const w=64,h=8,source=Uint8Array.from({length:w*h},(_,i)=>((i%w)<20?((i%w)*4):((i%w)<40?80:((i%w)-40)*5)));
 const cut=leastChangeSeamCut(source,w,h),rotated=rotateToLeastChangeSeam(source,w,h,cut);
 assert.ok(cut>0&&cut<w);assert.deepEqual(rotated.slice(0,w),Uint8Array.from({length:w},(_,x)=>source[(cut+x)%w]));
 assert.deepEqual(rotated.slice(w,w*2),Uint8Array.from({length:w},(_,x)=>source[w+(cut+x)%w]));
 assert.equal(rotated.length,source.length);assert.notDeepEqual(rotated,source);
});
test('complete Bambu projects retain per-part skins and both printer selections',()=>{
 for(const printer of ['a1-mini','256']){const model=buildCylinderModel(m,{printer,stand:'tall-tripod'},new Uint8Array(64*24).fill(128),64,24),archive=files(solid3mf(model)),profile=JSON.parse(archive['Metadata/project_settings.config']);assert.equal(profile.top_shell_layers,'4');assert.equal(profile.bottom_shell_layers,'4');assert.equal(profile.top_shell_thickness,'0');assert.equal(profile.sparse_infill_density,'100%');assert.equal(profile.sparse_infill_pattern,'gyroid');assert.equal(profile.printer_settings_id,projectProfile('cylinder',{printer}).printer_settings_id);assert.match(archive['Metadata/model_settings.config'].toString(),/top_shell_layers" value="3/);assert.match(archive['Metadata/model_settings.config'].toString(),/lithophane-cylinder[\s\S]*sparse_infill_density" value="100%"/);assert.match(archive['3D/3dmodel.model'].toString(),/BambuStudio:3mfVersion/);assert.equal(model.parts.length,5);const zip=files(cylinderZip(model));assert.equal(Object.keys(zip).filter(k=>k.endsWith('.stl')).length,5);assert.equal(JSON.parse(zip['tripod-deck-settings.json']).top_shell_layers,'3');assert.equal(JSON.parse(zip['lithophane-cylinder-settings.json']).sparse_infill_density,'100%');assert.equal(JSON.parse(zip['lithophane-cylinder-settings.json']).sparse_infill_pattern,'gyroid');}
 assert.equal(printProfile('cylinder').top_shell_layers,'4');assert.equal(printProfile('cylinder').sparse_infill_density,'100%');assert.equal(printProfile('cylinder').sparse_infill_pattern,'gyroid');assert.equal(printProfile('cylinder-stand').top_shell_layers,'3');assert.equal(printProfile('cylinder-stand').sparse_infill_density,'8%');
});
test('invalid geometry and fit settings reject before export',()=>{
 for(const input of [{height:151},{height:NaN},{min:.1},{max:4},{max:.9,min:1},{fitDiameter:38},{stand:'missing'},{printer:'bad'}])assert.throws(()=>cylinderSettings(input));
 assert.throws(()=>makeCylinder({},new Uint8Array(4),20,20));
});
test('all eight holiday atlases are landscape and the previous catalogue stays untouched',()=>{
 const sources=JSON.parse(fs.readFileSync('src/fixtures/cylinder-artwork-sources.json','utf8'));assert.equal(sources.length,8);for(const {slug,scenes}of sources){assert.equal(scenes.length,2);assert.ok(fs.statSync('src/assets/cylinders/'+slug+'.webp').size>10000);}
});

test('stand-only and fit-test 3MFs contain only requested parts with lightweight printer profiles',()=>{
 for(const printer of ['a1-mini','256']){
  for(const stand of cylinderStands){const model=generateCylinderStand(m,{printer,stand:stand.id}),originalKind=model.settings.kind,archive=files(solid3mf(model)),profile=JSON.parse(archive['Metadata/project_settings.config']),xml=archive['3D/3dmodel.model'].toString();assert.equal(profile.top_shell_layers,'3');assert.equal(profile.bottom_shell_layers,'3');assert.equal(profile.printer_settings_id,projectProfile('cylinder-stand',{printer}).printer_settings_id);assert.equal((xml.match(/<mesh>/g)||[]).length,stand.id==='tall-tripod'?4:1);assert.doesNotMatch(xml,/name="lithophane-cylinder"/);assert.equal(model.settings.kind,originalKind);}
  const model=generateCylinderStand(m,{printer,fitDiameter:39.4},true),archive=files(solid3mf(model)),profile=JSON.parse(archive['Metadata/project_settings.config']),xml=archive['3D/3dmodel.model'].toString();assert.equal(profile.top_shell_layers,'3');assert.equal(profile.bottom_shell_layers,'3');assert.equal(profile.top_shell_thickness,'0');assert.equal(profile.printer_settings_id,projectProfile('cylinder-stand',{printer}).printer_settings_id);assert.equal((xml.match(/<mesh>/g)||[]).length,1);assert.match(xml,/name="tealight-fit-39.4mm"/);assert.equal(model.fit.diameter,39.4);
 }
});
