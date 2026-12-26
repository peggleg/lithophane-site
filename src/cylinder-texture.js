// The source is always a complete landscape panorama. No cropping or mirroring.
// Overlap and crossfade the end strips without stretching texture columns.
// Both raster endpoints sample the middle of the overlap for an exact join.
// This periodic raster is shared by the preview, panorama download and mesh.
export function periodicTones(source,width,height,brightness=0,overlapFraction=.12){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<2||source.length!==width*height||!Number.isFinite(brightness)||!Number.isFinite(overlapFraction)||overlapFraction<=0||overlapFraction>=.5)throw Error('Invalid cylinder panorama.');
 const out=new Uint8Array(source.length),band=Math.max(3,Math.round(width*overlapFraction)),period=width-band;
 for(let y=0;y<height;y++){
  const start=y*width;
  const sample=x=>{const a=Math.floor(x),t=x-a;return source[start+a]*(1-t)+source[start+Math.min(width-1,a+1)]*t;};
  for(let x=0;x<width;x++){
   const at=(x/(width-1)*period+band/2)%period,u=Math.min(1,at/band),blend=u*u*(3-2*u);
   const tone=at<band?sample(period+at)*(1-blend)+sample(at)*blend:sample(at);
   out[start+x]=Math.round(Math.max(0,Math.min(255,tone+brightness*2.55)));
  }
 }
 return out;
}
export function balancedPeriodicTones(source,width,height,brightness=0){return periodicTones(source,width,height,brightness,.05);}
// Pick a vertical cut through the existing panorama where adjacent columns
// differ least. Rotating to this cut preserves one copy of every feature and
// avoids the doubled shadows caused by crossfading two busy edge strips.
export function leastChangeSeamCut(source,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<2||source.length!==width*height)throw Error('Invalid cylinder panorama.');
 let bestCut=1,bestScore=Infinity;
 for(let cut=1;cut<width;cut++){
  let total=0,maximum=0;
  for(let y=0;y<height;y++){const delta=Math.abs(source[y*width+cut]-source[y*width+cut-1]);total+=delta;maximum=Math.max(maximum,delta);}
  const score=total/height+maximum*.25;
  if(score<bestScore){bestScore=score;bestCut=cut;}
 }
 return bestCut;
}
export function rotateToLeastChangeSeam(source,width,height,cut=leastChangeSeamCut(source,width,height)){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<2||source.length!==width*height||!Number.isInteger(cut)||cut<1||cut>=width)throw Error('Invalid cylinder panorama.');
 const out=new Uint8Array(source.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)out[y*width+x]=source[y*width+(cut+x)%width];
 return out;
}
// Give the physical wrap boundary a consistent, very narrow decorative spine.
// The first and last raster columns are the same line on the closed mesh; two
// darker shoulders make the line read as an intentional engraved seam detail.
// This is applied to every cylinder panorama (catalogue and uploaded photos),
// so no individual artwork needs a hand-painted seam.
export function seamMotifTones(source,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<8||height<2||source.length!==width*height)throw Error('Invalid cylinder panorama.');
 const out=source.slice();
 for(let y=0;y<height;y++){
  const start=y*width,base=Math.round((source[start]+source[start+width-1])/2);
  const ridge=Math.max(0,Math.min(255,base+12)),shoulder=Math.max(0,Math.min(255,base-8));
  out[start]=out[start+width-1]=ridge;
  out[start+1]=out[start+width-2]=shoulder;
 }
 return out;
}
export function seamMetrics(tones,width,height){
 let maximum=0,total=0;for(let y=0;y<height;y++){const d=Math.abs(tones[y*width]-tones[y*width+width-1]);maximum=Math.max(maximum,d);total+=d;}
 return {maximum,mean:total/height};
}
