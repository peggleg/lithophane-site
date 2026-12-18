import test from 'node:test';
import assert from 'node:assert/strict';
import {photoLayout,drawPhoto,imageTones,dragCrop,orientedSize} from '../src/image-processing.js';
import {makePanel} from '../src/geometry.js';

test('fill mode cannot expose blank edges, even with an old zoom-out value',()=>{
 for(const [w,h,ratio]of [[2400,1000,1.2],[1000,2400,1.2],[1200,1000,1.2]]){
  for(const zoom of [25,50,100,200,400])for(const panx of [0,50,100])for(const pany of [0,50,100]){
   const r=photoLayout(w,h,ratio,{zoom,panx,pany});
   assert.equal(r.dx,0);assert.equal(r.dy,0);assert.equal(r.dw,1);assert.equal(r.dh,1);
   assert.ok(r.sx>=0&&r.sy>=0&&r.sx+r.sw<=w+1e-8&&r.sy+r.sh<=h+1e-8);
  }
 }
});

test('image fit modes resize freely while legacy cover stays the fill default',()=>{
 assert.deepEqual(photoLayout(1200,1000,1.2,{mode:'fill',scale:100,panx:25,pany:75}),photoLayout(1200,1000,1.2,{zoom:100,panx:25,pany:75}));
 const small=photoLayout(1200,1000,1.2,{mode:'custom',scale:50,panx:0,pany:100});
 assert.deepEqual([small.sx,small.sy,small.sw,small.sh],[0,0,1200,1000]);
 assert.deepEqual([small.dw,small.dh,small.dx,small.dy],[.5,.5,0,.5]);
 const fit=photoLayout(2000,1000,1,{mode:'fit',scale:400,panx:0,pany:100});
 assert.deepEqual([fit.dw,fit.dh,fit.dx,fit.dy],[1,.5,0,.5]);
 assert.deepEqual([fit.sx,fit.sy,fit.sw,fit.sh],[0,0,2000,1000]);
 const mixed=photoLayout(2000,1000,1,{mode:'custom',scale:75,panx:50,pany:50});
 assert.deepEqual([mixed.dw,mixed.dh,mixed.dx,mixed.dy],[1.5,.75,-.25,.125]);
 assert.deepEqual(photoLayout(2000,1000,1,{mode:'stretch',scale:20,panx:0,pany:100}),{sx:0,sy:0,sw:2000,sh:1000,dx:0,dy:0,dw:1,dh:1});
 assert.throws(()=>photoLayout(100,100,1,{mode:'bogus'}));
});

test('dragging follows a shrunken photo in custom mode',()=>{
 const start={panx:50,pany:50,width:600,height:500,dw:.5,dh:.5};
 assert.deepEqual(dragCrop(start,150,-125),{panx:100,pany:0});
 assert.deepEqual(dragCrop(start,-10000,10000),{panx:0,pany:100});
});

test('custom resize draws the whole photo into its shrunken dest rect',()=>{
 const ctx=recorder();
 drawPhoto(ctx,{width:1200,height:1000},600,500,1.2,{mode:'custom',scale:50,panx:0,pany:100});
 assert.deepEqual(ctx.calls[0].slice(0,4),[0,0,1200,1000]);
 assert.deepEqual(ctx.calls[0].slice(4),[0,250,300,250]);
});

test('rotated custom resize keeps its offset',()=>{
 const ctx=recorder();
 drawPhoto(ctx,{width:1200,height:1000},600,500,1.2,{rotation:90,mode:'custom',scale:50,panx:100,pany:0});
 assert.deepEqual(ctx.calls[0].slice(0,4),[0,0,1200,1000]);
 assert.deepEqual(ctx.calls[0].slice(4),[-250,-300,360,300]);
});

test('drag follows the photo and clamps at each edge',()=>{
 const start={panx:50,pany:50,width:600,height:500,imageWidth:1200,imageHeight:1000,sw:600,sh:500};
 assert.deepEqual(dragCrop(start,150,-125),{panx:25,pany:75});
 assert.deepEqual(dragCrop(start,10000,-10000),{panx:0,pany:100});
 assert.deepEqual(dragCrop(start,-10000,10000),{panx:100,pany:0});
 assert.deepEqual(dragCrop({...start,sw:1200,sh:1000},100,100),{panx:50,pany:50});
 const pan=dragCrop(start,150,-125),r=photoLayout(1200,1000,1.2,{zoom:200,...pan});
 assert.equal(r.sx,150);assert.equal(r.sy,375);assert.equal(r.dw,1);assert.equal(r.dh,1);
});

test('matching proportions can pan horizontally and vertically after zooming',()=>{
 const left=photoLayout(1200,1000,1.2,{zoom:200,panx:0,pany:0});
 const right=photoLayout(1200,1000,1.2,{zoom:200,panx:100,pany:100});
 assert.equal(left.sx,0);assert.equal(left.sy,0);
 assert.equal(right.sx,600);assert.equal(right.sy,500);
 for(const rect of [left,right]){assert.equal(rect.sw,600);assert.equal(rect.sh,500);}
 const fitted=photoLayout(1200,1000,1.2,{zoom:100,panx:100,pany:0});
 assert.equal(fitted.sx,0);assert.equal(fitted.sy,0);
});

test('crop stays inside landscape, portrait and matching photos at every position',()=>{
 for(const [w,h,ratio]of [[2400,1000,1.2],[1000,2400,1.2],[1200,1000,1.2]]){
  for(const zoom of [100,105,200,400])for(const panx of [0,50,100])for(const pany of [0,50,100]){
   const r=photoLayout(w,h,ratio,{zoom,panx,pany});
   assert.ok(r.sx>=0&&r.sy>=0&&r.sx+r.sw<=w+1e-8&&r.sy+r.sh<=h+1e-8);
   assert.ok(Math.abs(r.sw/r.sh-ratio)<1e-8);
   assert.ok(Math.abs(r.dw-1)<1e-12);assert.ok(Math.abs(r.dh-1)<1e-12);
  }
 }
});

test('whole-photo fit ignores crop-only settings and keeps centred margins',()=>{
 assert.deepEqual(photoLayout(2000,1000,1,{crop:'contain',zoom:400,panx:0,pany:100}),photoLayout(2000,1000,1,{crop:'contain'}));
});

test('preview and export draw exactly the same source crop at different raster sizes',()=>{
 const calls=[];
 const context={fillRect(){},drawImage(...args){calls.push(args);}};
 const image={width:1200,height:1000},adjustments={zoom:200,panx:100,pany:25};
 drawPhoto(context,image,720,600,1.2,adjustments);
 drawPhoto(context,image,601,501,1.2,adjustments);
 assert.deepEqual(calls[0].slice(1,5),[600,125,600,500]);
 assert.deepEqual(calls[1].slice(1,5),calls[0].slice(1,5));
 assert.deepEqual(calls[0].slice(5),[0,0,720,600]);
 assert.deepEqual(calls[1].slice(5),[0,0,601,501]);
});

test('moving a crop across a horizontal gradient changes exported relief',()=>{
 // Analytic gradient isolates crop math from browser interpolation and STL encoding.
 const heights=[];
 for(const panx of [0,100]){
  const rect=photoLayout(1200,1000,1.2,{zoom:200,panx});
  const pixels=new Uint8ClampedArray(3*2*4);
  for(let y=0;y<2;y++)for(let x=0;x<3;x++){
   const tone=(rect.sx+x*rect.sw/2)/1200*255,i=(y*3+x)*4;
   pixels.set([tone,tone,tone,255],i);
  }
  const mesh=makePanel({width:120,height:100,min:.8,max:3,cols:3,rows:2,tones:imageTones(pixels)});
  heights.push(mesh.vertices[2]);
 }
 assert.ok(heights[0]>heights[1]+1,'moving right selects brighter pixels and thinner plastic');
});

// Records the numeric draw arguments; the image itself is not part of the geometry.
function recorder(){
 const calls=[],transforms=[];
 return {calls,transforms,
  fillRect(){},save(){},restore(){},
  translate(...args){transforms.push(['translate',...args]);},
  rotate(...args){transforms.push(['rotate',...args]);},
  scale(...args){transforms.push(['scale',...args]);},
  drawImage(...args){calls.push(args.slice(1));},
 };
}

test('rotation swaps oriented dimensions and fills without blank edges',()=>{
 assert.deepEqual(orientedSize(1200,1000,0),{width:1200,height:1000});
 assert.deepEqual(orientedSize(1200,1000,90),{width:1000,height:1200});
 assert.deepEqual(orientedSize(1200,1000,180),{width:1200,height:1000});
 assert.deepEqual(orientedSize(1200,1000,270),{width:1000,height:1200});
 for(const rotation of [0,90,180,270])for(const zoom of [100,200])for(const panx of [0,50,100])for(const pany of [0,50,100]){
  const r=photoLayout(1200,1000,1.2,{rotation,zoom,panx,pany}),o=orientedSize(1200,1000,rotation);
  assert.ok(r.sx>=0&&r.sy>=0&&r.sx+r.sw<=o.width+1e-8&&r.sy+r.sh<=o.height+1e-8);
  assert.ok(Math.abs(r.sw/r.sh-1.2)<1e-8);
 }
});

test('contain mode keeps the whole rotated photo and its margins',()=>{
 const r=photoLayout(1200,800,1.2,{rotation:90,crop:'contain'});
 assert.deepEqual([r.sx,r.sy,r.sw,r.sh],[0,0,800,1200]);
 assert.ok(Math.abs(r.dw-5/9)<1e-8);assert.equal(r.dh,1);
 assert.ok(Math.abs(r.dx-2/9)<1e-8);assert.equal(r.dy,0);
});

test('rotation maps the oriented crop back to the source image',()=>{
 const image={width:1000,height:1200};
 const ctx=recorder();
 drawPhoto(ctx,image,600,500,1.2,{rotation:90});
 assert.deepEqual(ctx.calls[0].slice(0,4),[0,0,1000,1200]);
 assert.deepEqual(ctx.calls[0].slice(4),[-250,-300,500,600]);
 assert.deepEqual(ctx.transforms.find(t=>t[0]==='rotate'),['rotate',Math.PI/2]);
});

test('mirroring happens in screen space for both axes',()=>{
 const ctx=recorder();
 drawPhoto(ctx,{width:1200,height:1000},600,500,1.2,{mirrorX:true,mirrorY:true});
 assert.deepEqual(ctx.transforms.filter(t=>t[0]==='scale'),[['scale',-1,-1]]);
});

test('preview and export use the same rotated source crop',()=>{
 const a=recorder(),b=recorder(),image={width:1000,height:1200},adjustments={rotation:90,zoom:200,panx:25,pany:75};
 drawPhoto(a,image,720,600,1.2,adjustments);
 drawPhoto(b,image,601,501,1.2,adjustments);
 assert.deepEqual(a.calls[0].slice(0,4),b.calls[0].slice(0,4));
});

test('drag uses the oriented image axes after rotation',()=>{
 const layout=photoLayout(1200,1000,1.2,{rotation:90,zoom:200});
 const moved=dragCrop({panx:50,pany:50,width:600,height:500,imageWidth:1000,imageHeight:1200,sw:layout.sw,sh:layout.sh},100,0);
 assert.ok(moved.panx<50);
 assert.equal(moved.pany,50);
});

test('dragging right and down follows the displayed photo on mirrored axes',()=>{
 const start={panx:50,pany:50,width:600,height:500,imageWidth:1200,imageHeight:1000,sw:600,sh:500};
 const moved=dragCrop(start,150,125);
 for(const [mirrorX,mirrorY,sx,sy] of [[true,false,450,125],[false,true,150,375],[true,true,450,375]]){
  const rect=photoLayout(1200,1000,1.2,{zoom:200,...moved,mirrorX,mirrorY});
  assert.deepEqual([rect.sx,rect.sy],[sx,sy]);
 }
});

test('180 and 270 map their crop back to the source image too',()=>{
 for(const [rotation,rect,dest] of [[180,[468,120,576,480],[-300,-250,600,500]],[270,[200,120,400,480],[-250,-300,500,600]]]){
  const ctx=recorder();
  drawPhoto(ctx,{width:1200,height:960},600,500,1.2,{rotation,zoom:200,panx:25,pany:75});
  assert.deepEqual(ctx.calls[0].slice(0,4),rect);
  assert.deepEqual(ctx.calls[0].slice(4),dest);
 }
});

test('contain margins survive rotation and a single mirror stays screen-relative',()=>{
 const ctx=recorder();
 drawPhoto(ctx,{width:1000,height:1000},600,500,1.2,{rotation:90,crop:'contain',mirrorX:true});
 assert.deepEqual(ctx.calls[0].slice(4),[-250,-250,500,500]);
 assert.deepEqual(ctx.transforms,[['translate',300,250],['scale',-1,1],['rotate',Math.PI/2]]);
 assert.deepEqual(orientedSize(1200,1000,-90),orientedSize(1200,1000,270));
});
