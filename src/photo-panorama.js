// Centre-crop source rectangle that exactly fills a target segment.
export function coverRect(imageWidth, imageHeight, targetWidth, targetHeight) {
  if (![imageWidth, imageHeight, targetWidth, targetHeight].every(value => Number.isFinite(value) && value > 0)) throw Error('Invalid photo panorama segment.');
  const ratio = targetWidth / targetHeight;
  let sw = imageWidth, sh = imageHeight;
  if (imageWidth / imageHeight > ratio) sw = imageHeight * ratio;
  else sh = imageWidth / ratio;
  return {sx: (imageWidth - sw) / 2, sy: (imageHeight - sh) / 2, sw, sh};
}

// Draw 1-4 photos into one panorama canvas. Crop mode cover-crops each
// photo into its segment. Mirror mode draws each photo normally in the
// first half of its segment and flipped in the second half, so the
// segment joins and (for one photo) the outer wrap join are exact.
// Canonical panorama aspect. Both the preview and the mesh grid must
// crop the same source region, so segments are laid out at this ratio
// and then resampled to whatever size is requested.
export function photoSegmentAspect(count, wrap = 'crop') {
  if (!Number.isInteger(count) || count < 1 || count > 4) throw Error('Add one to four photos.');
  if (!['crop', 'mirror'].includes(wrap)) throw Error('Choose a photo wrap mode.');
  const segment = 3 / count;
  return wrap === 'mirror' ? segment / 2 : segment;
}

import {photoLayout} from './image-processing.js';

// Draws a rendered segment temp into place, extending its edge pixels over
// any margins (9-slice) so a shrunken photo never leaves blank bands.
function blitSegment(ctx, temp, x0, segW, segH, dxPx, dyPx, dwPx, dhPx) {
  const vx0 = Math.max(0, dxPx), vy0 = Math.max(0, dyPx), vx1 = Math.min(segW, dxPx + dwPx), vy1 = Math.min(segH, dyPx + dhPx);
  const ex0 = Math.max(0, Math.min(segW - 1, Math.floor(dxPx))), ey0 = Math.max(0, Math.min(segH - 1, Math.floor(dyPx)));
  const ex1 = Math.max(ex0, Math.max(0, Math.min(segW - 1, Math.ceil(dxPx + dwPx) - 1))), ey1 = Math.max(ey0, Math.max(0, Math.min(segH - 1, Math.ceil(dyPx + dhPx) - 1)));
  const slice = (sx, sy, sw, sh, dx, dy, dw, dh) => { if (sw > 0 && sh > 0 && dw > 0 && dh > 0) ctx.drawImage(temp, sx, sy, sw, sh, dx, dy, dw, dh); };
  if (vy0 > 0) {
    slice(ex0, ey0, 1, 1, x0, 0, vx0, vy0);
    slice(ex0, ey0, ex1 - ex0 + 1, 1, x0 + vx0, 0, vx1 - vx0, vy0);
    slice(ex1, ey0, 1, 1, x0 + vx1, 0, segW - vx1, vy0);
  }
  if (vx0 > 0) slice(ex0, ey0, 1, ey1 - ey0 + 1, x0, vy0, vx0, vy1 - vy0);
  slice(vx0, vy0, vx1 - vx0, vy1 - vy0, x0 + vx0, vy0, vx1 - vx0, vy1 - vy0);
  if (vx1 < segW) slice(ex1, ey0, 1, ey1 - ey0 + 1, x0 + vx1, vy0, segW - vx1, vy1 - vy0);
  if (vy1 < segH) {
    slice(ex0, ey1, 1, 1, x0, vy1, vx0, segH - vy1);
    slice(ex0, ey1, ex1 - ex0 + 1, 1, x0 + vx0, vy1, vx1 - vx0, segH - vy1);
    slice(ex1, ey1, 1, 1, x0 + vx1, vy1, segW - vx1, segH - vy1);
  }
}

export function photoPanoramaCanvas(images, width, height, wrap = 'crop', adjustments = null) {
  if (!Array.isArray(images) || !images.length || images.length > 4) throw Error('Add one to four photos.');
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 8 || height < 2) throw Error('Invalid photo panorama size.');
  if (!['crop', 'mirror'].includes(wrap)) throw Error('Choose a photo wrap mode.');
  for (const image of images) if (!image || !(image.width > 0) || !(image.height > 0)) throw Error('A photo could not be opened.');
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const segment = width / images.length;
  images.forEach((image, i) => {
    const x = i * segment, segW = wrap === 'mirror' ? segment / 2 : segment;
    const adj = adjustments?.[i] ?? null;
    const layout = adj
      ? photoLayout(image.width, image.height, photoSegmentAspect(images.length, wrap), {mode: adj.mode ?? 'fill', scale: adj.scale ?? 100, panx: adj.panx ?? 50, pany: adj.pany ?? 50})
      : {...coverRect(image.width, image.height, photoSegmentAspect(images.length, wrap), 1), dx: 0, dy: 0, dw: 1, dh: 1};
    const drawAt = x0 => {
      if (layout.dw === 1 && layout.dh === 1 && layout.dx === 0 && layout.dy === 0) {
        ctx.drawImage(image, layout.sx, layout.sy, layout.sw, layout.sh, x0, 0, segW, height);
        return;
      }
      const temp = document.createElement('canvas');
      temp.width = Math.max(1, Math.round(segW)); temp.height = height;
      const tctx = temp.getContext('2d');
      tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(image, layout.sx, layout.sy, layout.sw, layout.sh, layout.dx * segW, layout.dy * height, layout.dw * segW, layout.dh * height);
      blitSegment(ctx, temp, x0, segW, height, layout.dx * segW, layout.dy * height, layout.dw * segW, layout.dh * height);
    };
    if (wrap === 'crop') drawAt(x);
    else {
      drawAt(x);
      ctx.save();
      ctx.translate(x + segment, 0);
      ctx.scale(-1, 1);
      drawAt(0);
      ctx.restore();
    }
  });
  return canvas;
}
