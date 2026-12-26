import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {leastChangeSeamCut} from '../src/cylinder-texture.js';

const cataloguePath='src/cylinder-additions.json';
const catalogue=JSON.parse(fs.readFileSync(cataloguePath,'utf8'));
const entries=catalogue.filter(item=>item.collection==='newyear-2027');
if(entries.length!==12)throw Error(`Expected 12 New Year 2027 panoramas; found ${entries.length}.`);

for(const item of entries){
 const oldPath=path.join('src/assets/cylinders',item.asset);
 const {data,info}=await sharp(oldPath).greyscale().raw().toBuffer({resolveWithObject:true});
 if(info.width<info.height*2.5)throw Error(`${item.id} is not a wide panorama.`);
 const source=Uint8Array.from(data),cut=leastChangeSeamCut(source,info.width,info.height),rotated=Buffer.alloc(source.length);
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++)rotated[y*info.width+x]=source[y*info.width+(cut+x)%info.width];
 const asset=item.asset.replace(/\.webp$/,'-seam-rebuilt.webp');
 await sharp(rotated,{raw:{width:info.width,height:info.height,channels:1}}).webp({lossless:true,effort:6}).toFile(path.join('src/assets/cylinders',asset));
 item.asset=asset;
 item.seamMode='prewrapped';
 const check=await sharp(path.join('src/assets/cylinders',asset)).metadata();
 if(check.width!==info.width||check.height!==info.height)throw Error(`${asset} did not retain its original dimensions.`);
 const {data:rgb,info:rgbInfo}=await sharp(path.join('src/assets/cylinders',asset)).removeAlpha().raw().toBuffer({resolveWithObject:true});
 if(rgbInfo.channels!==3||rgb.some((value,index)=>index%3!==0&&value!==rgb[index-index%3]))throw Error(`${asset} is not monochrome.`);
 let sum=0,maximum=0;
 const {data:tones}=await sharp(path.join('src/assets/cylinders',asset)).greyscale().raw().toBuffer({resolveWithObject:true});
 for(let y=0;y<info.height;y++){const difference=Math.abs(tones[y*info.width]-tones[y*info.width+info.width-1]);sum+=difference;maximum=Math.max(maximum,difference);}
 const mean=sum/info.height;
 if(mean>15||maximum>150)throw Error(`${asset} seam check failed: mean ${mean.toFixed(2)}, max ${maximum}.`);
 console.log(`${item.name}: cut ${cut}, edge delta mean ${mean.toFixed(2)}, max ${maximum}`);
}
fs.writeFileSync(cataloguePath,JSON.stringify(catalogue,null,2)+'\n');
