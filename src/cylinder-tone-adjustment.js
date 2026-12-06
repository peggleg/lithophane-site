// Apply after brightness and seam processing, matching the flat studio tone order.
export function invertCylinderTones(tones,invert=false){
 if(typeof invert!=='boolean')throw Error('Invalid inversion setting.');
 return invert?Uint8Array.from(tones,tone=>255-tone):tones;
}
