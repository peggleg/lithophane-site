// Rotation arrives in 90° steps; any angle, including a negative one, folds into 0/90/180/270.
const normalise = rotation => (Math.round(rotation / 90) & 3) * 90;

export function orientedSize(width, height, rotation = 0) {
  return normalise(rotation) % 180 ? { width: height, height: width } : { width, height };
}

export function photoLayout(imageWidth, imageHeight, ratio, { rotation = 0, crop = 'cover', panx = 50, pany = 50, zoom = 100, mirrorX = false, mirrorY = false } = {}) {
  // The crop is chosen in the rotated view, so it is laid out on the oriented image.
  ({ width: imageWidth, height: imageHeight } = orientedSize(imageWidth, imageHeight, rotation));
  const imageRatio = imageWidth / imageHeight;
  let sx = 0, sy = 0, sw = imageWidth, sh = imageHeight, dx = 0, dy = 0, dw = 1, dh = 1;
  if (crop === 'cover') {
    if (imageRatio > ratio) sw = imageHeight * ratio;
    else sh = imageWidth / ratio;
    // Fill mode never exposes blank edges. Whole-photo fit is the explicit
    // alternative when preserving the complete composition matters more.
    const scale = Math.max(1, Math.min(4, zoom / 100));
    sw /= scale; sh /= scale;
    // Map screen-relative pan back to the source before the draw mirrors it.
    sx = (imageWidth - sw) * Math.max(0, Math.min(100, mirrorX ? 100 - panx : panx)) / 100;
    sy = (imageHeight - sh) * Math.max(0, Math.min(100, mirrorY ? 100 - pany : pany)) / 100;
  } else {
    dw = imageRatio > ratio ? 1 : imageRatio / ratio;
    dh = imageRatio > ratio ? ratio / imageRatio : 1;
    dx = (1 - dw) / 2; dy = (1 - dh) / 2;
  }
  return { sx, sy, sw, sh, dx, dy, dw, dh };
}

// Maps a rectangle in the rotated view back to the unrotated image (W, H).
function sourceRect(sx, sy, sw, sh, W, H, rotation) {
  if (rotation === 90) return { x: sy, y: H - sx - sw, w: sh, h: sw };
  if (rotation === 180) return { x: W - sx - sw, y: H - sy - sh, w: sw, h: sh };
  if (rotation === 270) return { x: W - sy - sh, y: sx, w: sh, h: sw };
  return { x: sx, y: sy, w: sw, h: sh };
}

export function drawPhoto(context, image, width, height, ratio, adjustments) {
  const layout = photoLayout(image.width, image.height, ratio, adjustments);
  context.fillStyle = 'white'; context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high';
  const { sx, sy, sw, sh, dx, dy, dw, dh } = layout;
  const { rotation = 0, mirrorX = false, mirrorY = false } = adjustments || {};
  const turn = normalise(rotation);
  if (!turn && !mirrorX && !mirrorY) {
    // Neutral output keeps the original single draw, so it stays byte-identical.
    context.drawImage(image, sx, sy, sw, sh, dx * width, dy * height, dw * width, dh * height);
  } else {
    const source = sourceRect(sx, sy, sw, sh, image.width, image.height, turn);
    // Layout margins are always centred, so the swapped destination only needs re-centring.
    const dest = orientedSize(dw * width, dh * height, turn);
    context.save();
    context.translate(width / 2, height / 2);
    // Scaling before rotating mirrors the photo on screen, not in its own rotated frame.
    context.scale(mirrorX ? -1 : 1, mirrorY ? -1 : 1);
    context.rotate(turn * Math.PI / 180);
    context.drawImage(image, source.x, source.y, source.w, source.h, -dest.width / 2, -dest.height / 2, dest.width, dest.height);
    context.restore();
  }
  return layout;
}

export function adjustedTone(r, g, b, { brightness = 0, contrast = 0, gamma = 0, invert = false } = {}) {
  const gain = (100 + contrast) / (100 - contrast);
  let tone = Math.max(0, Math.min(255, (r * 0.2126 + g * 0.7152 + b * 0.0722 - 127.5) * gain + 127.5 + brightness * 2.55));
  const midtones = Number.isFinite(gamma) ? Math.max(-100, Math.min(100, gamma)) : 0;
  if (midtones) {
    if (tone <= 1e-9) tone = 0;
    else if (tone >= 254.999999) tone = 255;
    else tone = 255 * Math.pow(tone / 255, Math.pow(2, -midtones / 50));
  }
  return invert ? 255 - tone : tone;
}

export function imageTones(rgba, adjustments) {
  const tones = new Float32Array(rgba.length / 4);
  for (let i = 0; i < tones.length; i++) {
    const j = i * 4;
    tones[i] = adjustedTone(rgba[j], rgba[j + 1], rgba[j + 2], adjustments);
  }
  return tones;
}

export function paintBacklight(pixels, adjustments, min, max) {
  let dark = 0, low = 0, high = 0, sum = 0;
  const rgba = pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const tone = adjustedTone(rgba[i], rgba[i + 1], rgba[i + 2], adjustments);
    sum += min + (1 - tone / 255) * (max - min); if (tone < 40) dark++;
    if (tone <= 1e-9) low++; else if (tone >= 254.999999) high++;
    // Illustrative transmission, not a calibrated filament/light prediction.
    const light = 0.18 + 0.82 * (tone / 255) ** 0.7;
    rgba[i] = 255 * light; rgba[i + 1] = 225 * light; rgba[i + 2] = 174 * light; rgba[i + 3] = 255;
  }
  const count = rgba.length / 4;
  return { darkFraction: dark / count, meanThickness: sum / count, clipLowFraction: low / count, clipHighFraction: high / count };
}

// Pointer movement follows the image, rather than the crop window. Clamp at the
// source edges so drag, sliders, preview and worker always describe one crop.
export function dragCrop(start, deltaX, deltaY) {
  const axis=(position,delta,displaySize,sourceSize,cropSize)=>{
    const travel=displaySize*(sourceSize/cropSize-1);
    return travel>1e-6?Math.max(0,Math.min(100,position-delta/travel*100)):position;
  };
  return {panx:axis(start.panx,deltaX,start.width,start.imageWidth,start.sw),pany:axis(start.pany,deltaY,start.height,start.imageHeight,start.sh)};
}
