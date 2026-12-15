// Apply after brightness and seam processing, matching the flat studio tone order.
export function gammaCylinderTones(tones, gamma = 0) {
  if (!Number.isFinite(gamma) || gamma < -100 || gamma > 100) throw Error('Invalid midtone setting.');
  if (!gamma) return tones;
  const exponent = Math.pow(2, -gamma / 50);
  return Uint8Array.from(tones, tone => Math.round(255 * Math.pow(tone / 255, exponent)));
}

export function cylinderClipFractions(tones) {
  let low = 0, high = 0;
  for (const tone of tones) {
    if (tone <= 0) low++;
    else if (tone >= 255) high++;
  }
  return { clipLowFraction: tones.length ? low / tones.length : 0, clipHighFraction: tones.length ? high / tones.length : 0 };
}

export function invertCylinderTones(tones, invert = false) {
  if (typeof invert !== 'boolean') throw Error('Invalid inversion setting.');
  return invert ? Uint8Array.from(tones, tone => 255 - tone) : tones;
}
