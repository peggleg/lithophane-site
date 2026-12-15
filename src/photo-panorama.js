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

export function photoPanoramaCanvas(images, width, height, wrap = 'crop') {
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
    const x = i * segment;
    if (wrap === 'crop') {
      const r = coverRect(image.width, image.height, photoSegmentAspect(images.length, wrap), 1);
      ctx.drawImage(image, r.sx, r.sy, r.sw, r.sh, x, 0, segment, height);
    } else {
      const half = segment / 2;
      const r = coverRect(image.width, image.height, photoSegmentAspect(images.length, wrap), 1);
      ctx.drawImage(image, r.sx, r.sy, r.sw, r.sh, x, 0, half, height);
      ctx.save();
      ctx.translate(x + segment, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(image, r.sx, r.sy, r.sw, r.sh, 0, 0, half, height);
      ctx.restore();
    }
  });
  return canvas;
}
