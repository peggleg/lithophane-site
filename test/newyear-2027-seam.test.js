import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import additions from '../src/cylinder-additions.json' with {type:'json'};

test('all New Year 2027 entries use replacement assets with no-overlap wrap seams',async()=>{
 const entries=additions.filter(item=>item.collection==='newyear-2027');
 assert.equal(entries.length,12);
 for(const item of entries){
  const file=`src/assets/cylinders/${item.asset}`;
  const original=`src/assets/cylinders/${item.asset.replace('-seam-rebuilt.webp','.webp')}`;
  assert.equal(item.seamMode,'prewrapped',item.id);
  assert.ok(item.asset.endsWith('-seam-rebuilt.webp'),item.id);
  assert.ok(fs.existsSync(file),item.id);
  assert.ok(fs.existsSync(original),`preserved original for ${item.id}`);
  const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  assert.ok(info.width>info.height*2.5,`${item.id} remains landscape`);
  assert.equal(info.channels,3);
  for(let p=0;p<data.length;p+=3)assert.equal(data[p],data[p+1],`${item.id} grayscale G`),assert.equal(data[p],data[p+2],`${item.id} grayscale B`);
  let total=0,max=0;
  for(let y=0;y<info.height;y++){const d=Math.abs(data[y*info.width*3]-data[(y*info.width+info.width-1)*3]);total+=d;max=Math.max(max,d);}
  assert.ok(total/info.height<12,`${item.id} mean edge step ${(total/info.height).toFixed(2)}`);
  assert.ok(max<150,`${item.id} maximum edge step ${max}`);
 }
});
