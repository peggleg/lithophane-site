import './style.css';import './theme.js';import './cylinder.css';
import {cylinderSettings,cylinderDefaults,cylinderStands,cylinderLightFits,cylinderImageGrid} from './cylinder-settings.js';
import {cylinderCollections,cylinderDesigns,cylinderArtwork} from './cylinder-artwork.js';
import {cylinderPreview} from './cylinder-preview.js';
import {mountPrinterPicker} from './printer-picker.js';
import {filamentParts,gramsText} from './filament.js';
import {profileSummary} from './print-profile.js';
import {cylinderOnly} from './cylinder-export.js';
import {addedDateText} from './cylinder-date.js';
import {photoSegmentAspect} from './photo-panorama.js';

const $=id=>document.getElementById(id),thumbs=import.meta.glob('./assets/cylinder-stands/*.webp',{eager:true,query:'?url',import:'default'});
let state={...cylinderDefaults},design=cylinderDesigns[0],model=null,worker=null,timer,revision=0,busy=false,art=null;
let photoMode=false,photoWrap='crop',photoEpoch=0;
const photoSlots=[null,null,null,null],photoNames=['','','',''],photoLoadRevisions=[0,0,0,0];
const activePhotos=()=>photoSlots.filter(slot=>slot&&slot.width>0&&slot.height>0);
const photoDesign=()=>({id:'photo',collection:'photo',season:'My photo',name:photoNames.filter(Boolean).join(' + ')||'My photo',row:0,rows:1,orientation:'landscape'});
function syncPhotoControls(){for(let i=1;i<=4;i++){$('photo-name-'+i).textContent=photoNames[i-1];$('photo-remove-'+i).hidden=!photoSlots[i-1];}syncPhotoAdjustments();}
const photoAdjustments=Array.from({length:4},()=>({mode:'fill',scale:100,panx:50,pany:50}));
function fitPercent(i){const slot=photoSlots[i-1];if(!slot)return 100;const ratio=photoSegmentAspect(Math.max(1,activePhotos().length),photoWrap),ir=slot.width/slot.height;return Math.round(100/Math.max(Math.max(1,ir/ratio),Math.max(1,ratio/ir)));}
function syncPhotoAdjustments(){
 for(let i=1;i<=4;i++){
  const adj=photoAdjustments[i-1],has=!!photoSlots[i-1];
  $('photo-adjust-'+i).hidden=!has;
  $('photo-mode-'+i).value=adj.mode;
  const shown=adj.mode==='fit'?fitPercent(i):adj.scale;
  $('photo-size-'+i).value=shown;$('photo-size-value-'+i).textContent=shown+'%';
  $('photo-panx-'+i).value=adj.panx;$('photo-panx-value-'+i).textContent=adj.panx+'%';
  $('photo-pany-'+i).value=adj.pany;$('photo-pany-value-'+i).textContent=adj.pany+'%';
  $('photo-size-'+i).disabled=!has||adj.mode==='stretch'||adj.mode==='fit';
  $('photo-panx-'+i).disabled=$('photo-pany-'+i).disabled=!has||adj.mode==='stretch';
 }
}
for(let i=1;i<=4;i++){
 const box=document.createElement('div');box.className='photo-adjust';box.id='photo-adjust-'+i;box.hidden=true;
 box.innerHTML=`<label>Image fit<select id="photo-mode-${i}"><option value="fill">Fill segment (crop)</option><option value="fit">Fit whole photo</option><option value="stretch">Stretch to segment</option><option value="custom">Custom size</option></select></label><label>Image size <output id="photo-size-value-${i}"></output><input id="photo-size-${i}" type="range" min="20" max="400" step="5"></label><label>Horizontal position <output id="photo-panx-value-${i}"></output><input id="photo-panx-${i}" type="range" min="0" max="100"></label><label>Vertical position <output id="photo-pany-value-${i}"></output><input id="photo-pany-${i}" type="range" min="0" max="100"></label>`;
 $('photo-remove-'+i).parentElement.append(box);
 $('photo-mode-'+i).onchange=()=>{const adj=photoAdjustments[i-1],prev=adj.mode;adj.mode=$('photo-mode-'+i).value;if(adj.mode==='fill'&&adj.scale<100)adj.scale=100;if(adj.mode==='custom'&&prev==='fit')adj.scale=fitPercent(i);syncPhotoAdjustments();generate();};
 for(const key of ['size','panx','pany']){
  const el=$('photo-'+key+'-'+i);
  el.oninput=()=>{const adj=photoAdjustments[i-1];if(key==='size'){adj.scale=Number(el.value);if(adj.mode==='fill'&&adj.scale<100)adj.mode='custom';}else adj[key]=Number(el.value);syncPhotoAdjustments();generate();};
 }
}
function setSourceMode(mode){photoMode=mode==='photo';$('source-mode').value=mode;$('catalogue-controls').hidden=photoMode;$('photo-controls').hidden=!photoMode;$('photo-wrap').value=photoWrap;}
let preview=null;try{preview=cylinderPreview($('model-canvas'));}catch{$('model-preview').textContent='3D preview needs WebGL. You can still generate and download your design.';}
const picker=mountPrinterPicker(printer=>{state.printer=printer;generate();});
const buttons=['stl','three-mf','cylinder-stl','cylinder-three-mf','stand-download','stand-three-mf','test-fit','fit-three-mf','print-guide','tripod-joint-test','tripod-legs'];
function showLightFit(){const fit=cylinderLightFits[state.lightSource],kit=state.lightSource==='bambu001',input=$('fitDiameter');input.min=fit.minDiameter;input.max=fit.maxDiameter;input.value=state.fitDiameter;$('light-fit-help').textContent=kit?`The 59 × 8 mm kit sits in a 5 mm deep recess with a 5 mm open cable channel; it projects 3 mm above the deck. Default diameter: ${fit.recessDiameter.toFixed(1)} mm. Print the small fit cup first.`:'Default 39 mm gives 1 mm total diameter clearance. The recess is 3 mm deep. Print the small fit cup first.';}
function showStand(value){$('stand-only').checked=value;$('lit').disabled=value;preview?.setStandOnly(value);$('parts-view').checked=false;preview?.setParts(false);}
function controls(){for(const id of buttons)$(id).disabled=!model||busy;$('panorama-download').disabled=!art||busy;$('cancel').hidden=!busy;}
function stop(){clearTimeout(timer);worker?.terminate();worker=null;busy=false;controls();}
function workerFor(token){const w=new Worker(new URL('./cylinder-worker.js',import.meta.url),{type:'module'});worker=w;w.onerror=()=>{if(token===revision){stop();$('feedback').textContent='Could not build the design. Change a setting to retry.';}};return w;}
function save(chunks,name,type='application/octet-stream'){const url=URL.createObjectURL(new Blob(chunks,{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function drawArt(value,activeDesign=design){
 const target=$('panorama');target.width=value.width;target.height=value.height;target.getContext('2d').drawImage(value.canvas,0,0);
 const seam=$('seam-preview'),balanced=activeDesign?.seamMode==='balanced',prewrapped=activeDesign?.seamMode==='prewrapped',strip=Math.round(value.width*(balanced||prewrapped ? .05 : .14));seam.width=strip*2;seam.height=value.height;const ctx=seam.getContext('2d');ctx.drawImage(value.canvas,value.width-strip,0,strip,value.height,0,0,strip,value.height);ctx.drawImage(value.canvas,0,0,strip,value.height,strip,0,strip,value.height);
 if(balanced){const x=strip,scale=value.width/1536;ctx.fillStyle='rgba(0,0,0,.68)';ctx.fillRect(x-scale,0,scale*2,value.height);ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillRect(x-scale*.25,0,scale*.5,value.height);}
 $('seam-status').textContent=`${activeDesign.name} · full landscape · 360° wrap · no overlapping edge blend · slim raised join motif. Expand below to inspect the join.`;
}
function clipNote(clip){
 const parts=[];
 if(clip?.clipHighFraction>0.01)parts.push(`${(clip.clipHighFraction*100).toFixed(1)}% highlights at minimum thickness`);
 if(clip?.clipLowFraction>0.01)parts.push(`${(clip.clipLowFraction*100).toFixed(1)}% shadows at maximum thickness`);
 return parts.length?` Clipping: ${parts.join('; ')}. Adjust brightness or midtones.`:'';
}
function generate(){
 const tripod=state.stand==='tall-tripod';
 for(const id of ['tripod-fit-options','tripod-joint-test','tripod-legs'])$(id).hidden=!tripod;
 const token=++revision;stop();model=null;art=null;controls();preview?.setModel(null);$('dimensions').textContent='';$('filament-estimate').textContent='';$('export-status').textContent='';$('rotation-value').textContent=state.rotation+'°';$('gamma-value').textContent=state.gamma;
 for(const b of $('stand-gallery').children)b.setAttribute('aria-pressed',String(b.dataset.stand===state.stand));
 for(const b of document.querySelectorAll('[data-design]'))b.setAttribute('aria-pressed',String(b.dataset.design===design.id));
 let settings;const activeDesign=photoMode?photoDesign():design,photos=activePhotos(),photoAdjustmentsForSlots=photoSlots.map((slot,idx)=>slot?photoAdjustments[idx]:null).filter(Boolean);
 try{settings={...cylinderSettings(state),designId:activeDesign.id,designName:activeDesign.name,photoWrap,photoCount:photos.length,photoAdjustments:photoAdjustmentsForSlots.map(adj=>({...adj}))};}catch(e){$('feedback').textContent=e.message;return;}
 if(photoMode&&!photos.length){$('feedback').textContent='Add at least one photo to build your cylinder.';$('photo-status').textContent='Add at least one photo above.';return;}
 $('feedback').textContent='Preparing your panorama and print parts…';busy=true;controls();
 timer=setTimeout(async()=>{try{
  const {cols,rows}=cylinderImageGrid(settings);
  const [full,grid]=await Promise.all([cylinderArtwork(activeDesign,1536,512,settings.brightness,settings.invert,settings.gamma,photoMode?photos:null,photoWrap,photoAdjustmentsForSlots),cylinderArtwork(activeDesign,cols,rows,settings.brightness,settings.invert,settings.gamma,photoMode?photos:null,photoWrap,photoAdjustmentsForSlots)]);
  if(token!==revision)return;art=full;drawArt(full,activeDesign);
  const w=workerFor(token);w.onmessage=({data})=>{if(token!==revision)return;if(data.error){stop();$('feedback').textContent=data.error;return;}model=data.model;model.previewAzimuth=activeDesign.previewAzimuth;stop();preview?.setModel(model);
   $('dimensions').textContent=`Cylinder: 90 mm diameter × ${settings.height} mm${settings.lid?' · solid top lid':''} · ${cylinderStands.find(s=>s.id===settings.stand).name} · ${model.seatZ} mm elevation`;
   $('assembly-note').textContent=model.note;
   $('feedback').textContent=`Design ready. Rotate the model to inspect the full landscape.${clipNote(full.clip)}`;
   $('filament-estimate').textContent=`Estimated PLA: ${gramsText(filamentParts(model.parts,'cylinder').reduce((n,p)=>n+p.grams,0))}. ${profileSummary('cylinder')} Stands: ${profileSummary('cylinder-stand')}`;
  };w.postMessage({action:'generate',settings,tones:grid.tones,cols,rows});
 }catch(e){if(token===revision){stop();$('feedback').textContent=e.message;}}},160);
}
function toggleOlder(expanded){
 const older=$('cylinder-older-gallery').children.length;
 $('cylinder-older').hidden=!expanded;$('cylinder-more').setAttribute('aria-expanded',String(expanded));
 $('cylinder-more').textContent=`${expanded?'Hide':'Show'} older pictures (${older})`;
}
async function selectCollection(id){
 showStand(false);$('collection').value=id;const choices=cylinderDesigns.filter(d=>d.collection===id),newest=choices.slice().reverse();design=newest[0];
 $('design').replaceChildren();$('design-gallery').replaceChildren();$('cylinder-older-gallery').replaceChildren();
 for(const d of choices)$('design').append(new Option(d.name,d.id));
 $('design').value=design.id;
 for(const [index,d] of newest.entries()){
  const b=document.createElement('button');b.type='button';b.className='cylinder-choice quiet';b.dataset.design=d.id;b.setAttribute('aria-pressed',String(d===design));const c=document.createElement('canvas');c.width=450;c.height=150;c.setAttribute('aria-hidden','true');b.append(c,document.createTextNode(d.name));const added=addedDateText(d);if(added){const when=document.createElement('small');when.className='added-date';when.textContent=added;b.append(when);}(index<5?$('design-gallery'):$('cylinder-older-gallery')).append(b);
  cylinderArtwork(d,450,150).then(a=>{c.getContext('2d').drawImage(a.canvas,0,0);}).catch(()=>{b.title='Panorama could not load; select to retry.';});
  b.onclick=()=>{design=d;$('design').value=d.id;showStand(false);generate();};
 }
 $('cylinder-more').hidden=newest.length<=5;toggleOlder(false);generate();
}
$('cylinder-more').onclick=()=>toggleOlder($('cylinder-older').hidden);
for(const c of cylinderCollections)$('collection').append(new Option(c.name,c.id));
for(const group of ['Desktop','Elevated']){const g=document.createElement('optgroup');g.label=group;for(const s of cylinderStands.filter(s=>s.group===group)){g.append(new Option(s.name,s.id));const b=document.createElement('button');b.type='button';b.className='stand-choice quiet';b.dataset.stand=s.id;const image=document.createElement('img');image.src=thumbs[`./assets/cylinder-stands/${s.id}.webp`];image.alt='';image.width=640;image.height=480;image.loading='lazy';image.decoding='async';const label=document.createElement('span');label.textContent=s.name;const detail=document.createElement('small');detail.textContent=s.group+' · '+s.height+' mm';b.append(image,label,detail);b.onclick=()=>{state.stand=s.id;$('stand').value=s.id;showStand(true);generate();};$('stand-gallery').append(b);}$('stand').append(g);}
$('collection').oninput=()=>selectCollection($('collection').value);
$('design').oninput=()=>{design=cylinderDesigns.find(d=>d.id===$('design').value);if($('cylinder-older-gallery').querySelector(`[data-design="${design.id}"]`))toggleOlder(true);showStand(false);generate();};
$('stand').oninput=()=>{state.stand=$('stand').value;showStand(true);generate();};
$('invert').onchange=()=>{state.invert=$('invert').checked;generate();};
$('lid').onchange=()=>{state.lid=$('lid').checked;generate();};
$('lightSource').oninput=()=>{state.lightSource=$('lightSource').value;state.fitDiameter=cylinderLightFits[state.lightSource].recessDiameter;showLightFit();generate();};
$('detail').onchange=()=>{state.detail=$('detail').value;generate();};
for(const id of ['height','min','max','fitDiameter','tripodPegWidth','brightness','gamma','rotation'])$(id).oninput=()=>{state[id]=Number($(id).value);generate();};
$('source-mode').onchange=()=>{setSourceMode($('source-mode').value);showStand(false);generate();};
$('photo-wrap').onchange=()=>{photoWrap=$('photo-wrap').value;generate();};
for(let i=1;i<=4;i++){
 $('photo-'+i).oninput=async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  const slot=i-1,token=++photoLoadRevisions[slot],epoch=photoEpoch;
  $('photo-status').textContent='Opening photo locally…';$('feedback').textContent='Opening photo locally…';
  let bitmap;
  try{
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('Choose a JPEG, PNG or WebP photo under 20 MB.');
   bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
   if(token!==photoLoadRevisions[slot]||epoch!==photoEpoch){bitmap.close();return;}
   if(bitmap.width*bitmap.height>24000000){bitmap.close();throw Error('Choose a photo no larger than 24 megapixels.');}
  }catch(err){
   bitmap?.close();
   if(token===photoLoadRevisions[slot]&&epoch===photoEpoch){
    $('photo-status').textContent=err.message;
    $('feedback').textContent=model?`Could not use that photo. ${err.message}`:err.message;
   }
   return;
  }
  photoSlots[slot]?.close();photoSlots[slot]=bitmap;photoNames[slot]=file.name;Object.assign(photoAdjustments[slot],{mode:'fill',scale:100,panx:50,pany:50});syncPhotoControls();$('photo-status').textContent='';generate();
 };
 $('photo-remove-'+i).onclick=()=>{photoLoadRevisions[i-1]++;photoSlots[i-1]?.close();photoSlots[i-1]=null;photoNames[i-1]='';Object.assign(photoAdjustments[i-1],{mode:'fill',scale:100,panx:50,pany:50});syncPhotoControls();generate();};
}
$('stand-only').onchange=()=>{$('lit').disabled=$('stand-only').checked;preview?.setStandOnly($('stand-only').checked);};
$('lit').onchange=()=>preview?.setLit($('lit').checked);$('parts-view').onchange=()=>preview?.setParts($('parts-view').checked);$('reset-view').onclick=()=>preview?.reset();
$('cancel').onclick=()=>{photoEpoch++;++revision;stop();model=null;art=null;controls();$('feedback').textContent='Cancelled. Change a setting to rebuild.';};
$('reset').onclick=()=>{photoEpoch++;for(let i=0;i<4;i++){photoLoadRevisions[i]++;photoSlots[i]?.close();photoSlots[i]=null;photoNames[i]='';}photoWrap='crop';setSourceMode('catalogue');for(const adj of photoAdjustments)Object.assign(adj,{mode:'fill',scale:100,panx:50,pany:50});syncPhotoControls();state={...cylinderDefaults};picker.reset();for(const id of ['height','min','max','fitDiameter','tripodPegWidth','brightness','gamma','rotation','stand','lightSource','detail'])$(id).value=state[id];showLightFit();$('invert').checked=state.invert;$('lid').checked=state.lid;$('parts-view').checked=false;$('lit').checked=true;preview?.setParts(false);preview?.setLit(true);selectCollection('christmas');};
function exportFile(format,{standOnly=false,cylinderOnly:onlyCylinder=false,test=false,tripodTest=false,legsOnly=false}={}){
 if(!model||busy)return;const token=revision,original=model;stop();busy=true;controls();$('export-status').textContent='Preparing your download…';
 const w=workerFor(token);const send=m=>w.postMessage({action:'export',format,model:m});
 w.onmessage=({data})=>{if(token!==revision)return;if(data.error){stop();$('export-status').textContent=data.error;return;}if(data.model){send(data.model);return;}
  const peg=state.tripodPegWidth.toFixed(2).replace('.','p');
  const suffix=tripodTest?'tripod-joint-test-'+peg+'mm':legsOnly?'tripod-replacement-legs-'+peg+'mm':test||format==='fit'?(state.lightSource==='bambu001'?'bambu-led-001-fit-':'tealight-fit-')+state.fitDiameter.toFixed(1)+'mm':onlyCylinder?(photoMode?'my-photo':design.id)+'-cylinder-only':standOnly?state.stand+(state.lightSource==='bambu001'?'-bambu-led-001':'')+(state.stand==='tall-tripod'?'-pegs-'+peg+'mm':''):(photoMode?'my-photo':design.id)+'-'+state.stand+(state.lightSource==='bambu001'?'-bambu-led-001':''),ext=format==='3mf'?'3mf':format==='guide'?'txt':format==='fit'||format==='single-stl'?'stl':'zip';
  save(data.chunks,'peggleg-'+suffix+(state.lid&&!standOnly&&!test&&!tripodTest&&!legsOnly?'-lidded':'')+'.'+ext);stop();$('export-status').textContent='File generated. Check your browser downloads.';
 };
 if(tripodTest)w.postMessage({action:'generate',settings:original.settings,options:{tripodTest:true}});
 else if(legsOnly)send({...original,parts:original.parts.filter(p=>p.role==='stand-leg')});
 else if(test||format==='fit')w.postMessage({action:'generate',settings:original.settings,options:{test:true}});
 else if(onlyCylinder)send(cylinderOnly(original));
 else if(standOnly)send({...original,parts:original.parts.filter(p=>p.role!=='cylinder')});else send(original);
}
$('stl').onclick=()=>exportFile('stl');$('three-mf').onclick=()=>exportFile('3mf');$('stand-download').onclick=()=>exportFile('stl',{standOnly:true});$('test-fit').onclick=()=>exportFile('fit');$('print-guide').onclick=()=>exportFile('guide');
$('cylinder-stl').onclick=()=>exportFile('single-stl',{cylinderOnly:true});$('cylinder-three-mf').onclick=()=>exportFile('3mf',{cylinderOnly:true});
$('stand-three-mf').onclick=()=>exportFile('3mf',{standOnly:true});$('fit-three-mf').onclick=()=>exportFile('3mf',{test:true});
$('tripod-joint-test').onclick=()=>exportFile('3mf',{tripodTest:true});$('tripod-legs').onclick=()=>exportFile('3mf',{legsOnly:true});
$('panorama-download').onclick=()=>{if(!art||busy)return;art.canvas.toBlob(blob=>{if(blob)save([blob],'peggleg-'+(photoMode?'my-photo':design.id)+'-seamless-landscape.png','image/png');},'image/png');};
window.addEventListener('pagehide',()=>{++revision;stop();for(const slot of photoSlots)slot?.close();preview?.dispose();});
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return;
 let cleared=false;
 for(let i=0;i<4;i++)if(photoSlots[i]&&!(photoSlots[i].width>0)){photoSlots[i]=null;photoNames[i]='';cleared=true;}
 if(cleared){syncPhotoControls();const panorama=$('panorama'),seam=$('seam-preview');panorama.width=1;panorama.height=1;seam.width=1;seam.height=1;$('seam-status').textContent='';generate();}
});
selectCollection('christmas');
