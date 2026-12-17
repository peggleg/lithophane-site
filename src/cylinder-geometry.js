import {cylinderSettings,cylinderStands,cylinderSpec as S,cylinderLightFits,tripodFitSpec as T} from './cylinder-settings.js';
import {assertPrintSize} from './printer-settings.js';
import {productKernel} from './product-kernel.js';

export function makeCylinder(input,tones,cols,rows){
 const p=cylinderSettings(input);
 if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<16||rows<2||cols>1200||rows>600||tones.length!==cols*rows||tones.some(t=>!Number.isFinite(t)||t<0||t>255))throw Error('Invalid cylinder image grid.');
 const lidZ=p.height-S.lidThickness;
 const levels=[...new Set([0,3,5.4,p.height-2.4,p.height,...(p.lid?[lidZ]:[]),...Array.from({length:rows},(_,y)=>p.height*y/(rows-1))])].sort((a,b)=>a-b),meshRows=levels.length;
 // With a lid the bore ends at the lid underside; the outer wall keeps every texture row.
 const innerRows=p.lid?levels.filter(z=>z<=lidZ+1e-9).length:meshRows,outerCount=cols*meshRows,innerCount=cols*innerRows;
 const v=new Float32Array((outerCount+innerCount+(p.lid?2:0))*3),faces=[];
 for(let y=0;y<meshRows;y++)for(let x=0;x<cols;x++){
  const z=levels[y],a=2*Math.PI*x/cols;
  // Rotate the complete texture around the cylinder; never crop its edges.
  const tx=(x+Math.round(p.rotation/360*cols))%cols,t=tones[Math.round((1-z/p.height)*(rows-1))*cols+tx],thickness=p.min+(1-t/255)*(p.max-p.min);
  const ramp=Math.min(1,Math.max(0,(z-3)/2.4),Math.max(0,(p.height-z)/2.4));
  const radius=S.outerDiameter/2*(1-ramp)+(S.innerDiameter/2+thickness)*ramp;
  const i=y*cols+x;v.set([radius*Math.cos(a),radius*Math.sin(a),z],i*3);
  if(y<innerRows)v.set([42*Math.cos(a),42*Math.sin(a),z],(outerCount+i)*3);
 }
 for(let y=0;y<meshRows-1;y++)for(let x=0;x<cols;x++){
  const a=y*cols+x,b=y*cols+(x+1)%cols,c=a+cols,d=b+cols;
  faces.push(a,b,d,a,d,c);
  if(y<innerRows-1)faces.push(a+outerCount,d+outerCount,b+outerCount,a+outerCount,c+outerCount,d+outerCount);
 }
 for(let x=0;x<cols;x++){
  const a=x,b=(x+1)%cols;
  faces.push(a,a+outerCount,b+outerCount,a,b+outerCount,b);
  if(!p.lid){const c=(meshRows-1)*cols+x,d=(meshRows-1)*cols+(x+1)%cols;faces.push(c,d,d+outerCount,c,d+outerCount,c+outerCount);}
 }
 if(p.lid){
  const topCentre=outerCount+innerCount,underCentre=topCentre+1,topRing=(meshRows-1)*cols,underRing=(innerRows-1)*cols+outerCount;
  v.set([0,0,p.height],topCentre*3);v.set([0,0,lidZ],underCentre*3);
  for(let x=0;x<cols;x++){const a=topRing+x,b=topRing+(x+1)%cols,c=underRing+x,d=underRing+(x+1)%cols;faces.push(topCentre,a,b,underCentre,d,c);}
  // Export lid-down (a cup): flip the finished solid so the lid rests on the bed.
  for(let i=0;i<v.length;i+=3){v[i+1]=-v[i+1];v[i+2]=p.height-v[i+2];}
 }
 const mesh={vertices:v,faces:new Uint32Array(faces),outerCount};assertPrintSize([90,90,p.height],p);return mesh;
}

export function generateCylinderStand(module,input,test=false){
 const p=cylinderSettings(input),stand=cylinderStands.find(s=>s.id===p.stand),fit=cylinderLightFits[p.lightSource];
 if(!test&&stand.style==='tripod')return generateTripod(module,p);
 const K=productKernel(module,p),{C,M,own,cyl,add}=K;
 const union=solids=>own(M.union(solids)),sub=(a,b)=>own(a.subtract(b));
 const revolve=points=>own(own(new C([points],'NonZero')).revolve(160));
 try{
  if(test){
   const kit=p.lightSource==='bambu001',height=kit?7:5,depth=kit?5:3;
   let cup=sub(cyl(p.fitDiameter/2+3,height),cyl(p.fitDiameter/2,depth+1,0,0,height-depth));
   if(kit)cup=sub(cup,cableChannel(K,height,fit.cableWidth,depth));
   const part=add((kit?'bambu-led-001-fit-':'tealight-fit-')+p.fitDiameter.toFixed(1)+'mm','tealight-fit',cup);
   part.colour='#e9dfcc';return K.finish({fit:{diameter:p.fitDiameter,depth},note:kit?'Check the 59 × 8 mm LED Kit 001 in the recess and route its cable through the open 5 mm channel. The LED projects 3 mm above the seating surface.':'Print this small cup first. The 38 × 19 mm LED tealight should drop in and lift out easily.',printPlates:true});
  }
  const H=stand.height;
  let body;
  if(stand.group==='Desktop')body=revolve([[0,0],[50,0],[51,1],[51,H-4],[49,H-2],[48,H],[0,H]]);
  else if(stand.style==='plinth')body=revolve([[0,0],[62.5,0],[62.5,10],[57.5,15],[57.5,25],[52.5,30],[52.5,42],[48,47],[48,H],[0,H]]);
  else{
   body=revolve([[0,0],[62.5,0],[62.5,3],[59,7],[46,12],[34,19],[27,28],[23,40],[23,H-30],[30,H-22],[38,H-14],[46,H-6],[48,H-3],[48,H],[0,H]]);
   if(stand.style==='woodland'){
    body=own(body.warp(v=>{const r=Math.hypot(v[0],v[1]);if(v[2]>18&&v[2]<H-16&&r>15){const a=Math.atan2(v[1],v[0]),d=.6*Math.sin(24*a+v[2]*.12);v[0]*=(r+d)/r;v[1]*=(r+d)/r;}}));
   }
  }
  // Shallow embossed side decoration stays below the mating deck.
  const motifs=[];
  if(['christmas','autumn','spring'].includes(stand.style)){
   for(let j=0;j<12;j++){
    const r=50.4,z=H/2;
    if(stand.style==='spring'){
     for(let k=0;k<5;k++){const b=k*2*Math.PI/5;motifs.push(own(M.sphere(1.8,12).scale([1.1,.6,1.1]).translate([r+2*Math.cos(b),0,z+2*Math.sin(b)]).rotate([0,0,j*30])));}
    }else if(stand.style==='autumn'){
     motifs.push(own(M.sphere(1,16).scale([1.2,4,3]).rotate([25,0,0]).translate([r,0,z]).rotate([0,0,j*30])));
    }else{
     for(let k=0;k<3;k++){const dz=2-k*2;motifs.push(own(own(new C([[[0,dz+3],[-(k+1)*1.2,dz],[(k+1)*1.2,dz]]],'NonZero')).extrude(1.4).rotate([90,0,90]).translate([r-.4,0,z]).rotate([0,0,j*30])));}
    }
   }
  }
  if(motifs.length)body=union([body,...motifs]);
  const recess=cyl(p.fitDiameter/2,fit.recessDepth+1,0,0,H-fit.recessDepth),lip=sub(cyl(47.3,2,0,0,H),cyl(S.seatDiameter/2,2.2,0,0,H-.1));
  body=union([sub(body,recess),lip]);if(p.lightSource==='bambu001')body=sub(body,cableChannel(K,H,fit.cableWidth,fit.recessDepth));const part=add(stand.id,'stand',body,[0,0,0],stand.colour);part.printKind='cylinder-stand';
  return K.finish({seatZ:H,fit:{diameter:p.fitDiameter,depth:fit.recessDepth,seatDiameter:S.seatDiameter},printPlates:true,note:p.lightSource==='bambu001'?'Seat the 59 × 8 mm Bambu LED Kit 001 in the 5 mm recess and route its cable through the open 5 mm channel, then lower the cylinder into the locating lip. The light projects 3 mm above the deck.':'Place the LED tealight in the centre recess, then lower the open-bottom cylinder into the outer locating lip. Lift the cylinder off to reach the switch.'});
 }finally{K.dispose();}
}

function generateTripod(module,p){
 const K=productKernel(module,p),{C,own,cyl,add}=K,H=85,fit=cylinderLightFits[p.lightSource];
 try{
  let deck=own(cyl(48,8,0,0,H-8).subtract(cyl(p.fitDiameter/2,fit.recessDepth+1,0,0,H-fit.recessDepth)));
  const lip=own(cyl(47.3,2,0,0,H).subtract(cyl(S.seatDiameter/2,2.2,0,0,H-.1)));deck=own(deck.add(lip));
  if(p.lightSource==='bambu001')deck=own(deck.subtract(cableChannel(K,H,fit.cableWidth,fit.recessDepth)));
  for(let j=0;j<3;j++){
   const a=j*120,rad=a*Math.PI/180,x=36*Math.cos(rad),y=36*Math.sin(rad);
   deck=own(deck.subtract(own(own(C.square([T.socketWidth,T.socketWidth],true)).extrude(T.socketDepth+.1).rotate([0,0,a]).translate([x,y,H-8-.1]))));
   const w=p.tripodPegWidth;
   const profile=own(new C([[[48-w/2,0],[48+w/2,0],[36+w/2,H-8],[36-w/2,H-8]]],'NonZero'));
   const body=own(profile.extrude(w).rotate([90,0,0]).translate([0,w/2,0]));
   const leg=own(body.add(tripodPeg(K,w,36,0,H-8)));
   const part=add('tripod-leg-'+(j+1),'stand-leg',leg,[90,0,0],'#c5a37c');part.printKind='cylinder-stand';
   const [ax,ay]=part.assembly;part.assembly[0]=ax*Math.cos(rad)-ay*Math.sin(rad);part.assembly[1]=ax*Math.sin(rad)+ay*Math.cos(rad);part.rotation[2]=rad;part.rotationOrder='ZYX';
  }
  const part=add('tripod-deck','stand-deck',deck,[0,0,0],'#c5a37c');part.printKind='cylinder-stand';
  return K.finish({seatZ:H,fit:{diameter:p.fitDiameter,depth:fit.recessDepth,seatDiameter:S.seatDiameter},tripodFit:{...T,pegWidth:p.tripodPegWidth,tipWidth:p.tripodPegWidth-T.leadIn},printPlates:true,note:`Print the tripod joint test first. The tapered pegs are ${p.tripodPegWidth.toFixed(2)} mm wide at the root and ${(p.tripodPegWidth-T.leadIn).toFixed(2)} mm at the tip, for the existing 10.4 mm nominal sockets. Choose the smallest test peg that holds firmly and can be seated by hand. Increase the peg width if loose; reduce it if too tight. Replacement legs fit the existing plate. Print the deck flat underside down and legs on their supplied broad sides at 100% scale. Seat each leg shoulder against the underside of the deck. ${p.lightSource==='bambu001'?'Seat the 59 × 8 mm Bambu LED Kit 001 in the 5 mm recess, route its cable through the open 5 mm channel and lower the cylinder into the locating lip. The light projects 3 mm above the deck.':'Place the LED tealight in its recess and lower the cylinder into the locating lip.'}`});
 }finally{K.dispose();}
}

// The open radial slot lets the attached cable be placed from above. At 60° it
// passes between the tripod sockets at 0°, 120° and 240°.
function cableChannel(K,top,width,depth){return K.own(K.own(K.C.square([60,width],true)).extrude(depth+2.2).translate([50,0,top-depth]).rotate([0,0,60]));}

function tripodPeg(K,width,x=0,y=0,z=0){
 const tip=width-T.leadIn;
 return K.own(K.M.cylinder(T.pegDepth,width/Math.SQRT2,tip/Math.SQRT2,4).rotate([0,0,45]).translate([x,y,z]));
}

export function generateTripodFitTest(module,input){
 const p=cylinderSettings({...input,stand:'tall-tripod'}),K=productKernel(module,p),{C,own,box,add}=K;
 try{
  let block=box(66,24,8,0,0,0,2);
  const centre=Math.max(10.3,Math.min(10.7,p.tripodPegWidth));
  const widths=[-.1,0,.1].map(delta=>Math.round((centre+delta)*100)/100);
  for(let i=0;i<3;i++){
   const x=(i-1)*22,w=widths[i];
   block=own(block.subtract(own(C.square([T.socketWidth,T.socketWidth],true).extrude(T.socketDepth+.1).translate([x,0,-.1]))));
   for(let j=0;j<=i;j++)block=own(block.add(box(.9,6,.6,x+(j-i/2)*2,0,8,.1)));
   let pin=own(own(C.square([w,w],true)).extrude(12).add(tripodPeg(K,w,0,0,12)));
   for(let j=0;j<=i;j++)pin=own(pin.add(own(C.square([w-2,.8],true).extrude(.6).rotate([90,0,0]).translate([0,w/2+.4,3+j*1.5]))));
   const part=add(`tripod-test-pin-${i+1}-${w.toFixed(2).replace('.','p')}mm`,'tripod-fit-pin',pin,[90,0,0],'#c5a37c');part.printKind='cylinder-stand';part.pegWidth=w;part.ridges=i+1;
  }
  const socket=add('tripod-socket-test-10p4mm','tripod-fit-sockets',block,[0,0,0],'#e9dfcc');socket.printKind='cylinder-stand';
  return K.finish({printPlates:true,tripodFit:{...T,pegWidths:widths},note:`Tripod joint test for existing 10.4 mm nominal sockets. Print the socket block underside down and the pins on their supplied broad sides, at 100% scale with the same filament and settings as the legs. Pins with 1, 2 and 3 ridges have root widths ${widths.map(w=>w.toFixed(2)+' mm').join(', ')} respectively. Try them in the test block or your existing plate. Choose the smallest width that holds firmly and seats by hand, then set Tripod peg width to that value and download Replacement tripod legs. Each tapered peg enters 3.8 mm, leaving 0.2 mm roof clearance.`});
 }finally{K.dispose();}
}

export function buildCylinderModel(module,input,tones,cols,rows,{test=false,standOnly=false,tripodTest=false}={}){
 if(tripodTest)return generateTripodFitTest(module,input);
 const p=cylinderSettings(input),model=generateCylinderStand(module,p,test);if(test||standOnly)return model;
 const mesh=makeCylinder(p,tones,cols,rows),bounds={min:[-45,-45,0],max:[45,45,p.height]};
 model.parts.unshift({name:'lithophane-cylinder',role:'cylinder',printKind:'cylinder',mesh,bounds,printSize:[90,90,p.height],assembly:[0,0,p.lid?model.seatZ+p.height:model.seatZ],rotation:p.lid?[Math.PI,0,0]:[0,0,0],x:45,y:45,colour:'#fff4dd'});
 model.height=model.seatZ+p.height;return model;
}
