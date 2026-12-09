import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile} from 'node:fs/promises';
import {dirname, join, resolve, sep} from 'node:path';

const root = process.cwd();
const maxDimension = 1600;
const quality = 95;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const archive = resolve(process.env.ASSET_ARCHIVE_DIR || join(root, '..', 'lithophane-asset-archive', `pre-optimization-${stamp}`));
if (archive === root || archive.startsWith(`${root}${sep}`)) throw Error('Set ASSET_ARCHIVE_DIR to a directory outside the repository.');

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function withRetry(action, attempts = 10) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= attempts || !['EBUSY', 'EPERM', 'EACCES', 'ENOTEMPTY'].includes(error.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, 250 * attempt));
    }
  }
}
const flatNames = (await readdir(join(root, 'src/assets'))).filter(name => name.endsWith('.png') && !name.startsWith('home-')).sort();
const cylinderNames = (await readdir(join(root, 'src/assets/cylinders'))).filter(name => name.endsWith('.webp')).sort();
if (flatNames.length !== 249) throw Error(`Expected 249 flat masters, found ${flatNames.length}`);
if (!cylinderNames.length) throw Error('No cylinder artwork found');

const originals = [
  ...flatNames.map(name => `src/assets/${name}`),
  ...cylinderNames.map(name => `src/assets/cylinders/${name}`),
];

console.log(`Archiving ${originals.length} originals to ${archive}`);
const manifest = {createdAt: new Date().toISOString(), maxDimension, quality, files: []};
for (const path of originals) {
  const source = join(root, path);
  const destination = join(archive, 'files', path);
  await mkdir(dirname(destination), {recursive: true});
  await copyFile(source, destination);
  const bytes = await readFile(destination);
  manifest.files.push({path, bytes: bytes.length, sha256: hash(bytes)});
}
await mkdir(join(archive, 'source'), {recursive: true});
await copyFile(join(root, 'src/seasonal.js'), join(archive, 'source/seasonal.js'));
manifest.source = {path: 'src/seasonal.js', sha256: hash(await readFile(join(archive, 'source/seasonal.js')))};
await writeFile(join(archive, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);

for (const entry of manifest.files) {
  if (hash(await readFile(join(archive, 'files', entry.path))) !== entry.sha256) throw Error(`Archive verification failed: ${entry.path}`);
}
console.log('Archive verified');

const derivatives = [];
let originalBytes = 0;
for (const [index, path] of originals.entries()) {
  const source = join(root, path);
  originalBytes += (await stat(source)).size;
  const temp = source.replace(/\.(png|webp)$/, '.optimized.webp');
  await sharp(source)
    .rotate()
    .resize({width: maxDimension, height: maxDimension, fit: 'inside', withoutEnlargement: true, kernel: 'lanczos3'})
    .webp({quality, effort: 6})
    .toFile(temp);
  const metadata = await sharp(temp).metadata();
  if (metadata.format !== 'webp' || metadata.width > maxDimension || metadata.height > maxDimension) throw Error(`Invalid derivative: ${path}`);
  derivatives.push({path, temp, width: metadata.width, height: metadata.height, bytes: (await stat(temp)).size});
  if ((index + 1) % 50 === 0) console.log(`Encoded ${index + 1}/${originals.length}`);
}

let derivativeBytes = 0;
for (const derivative of derivatives) {
  const target = derivative.path.replace(/\.png$/, '.webp');
  const absoluteTarget = join(root, target);
  await withRetry(() => rm(absoluteTarget, {force: true}));
  await withRetry(() => rename(derivative.temp, absoluteTarget));
  if (derivative.path.endsWith('.png')) await withRetry(() => rm(join(root, derivative.path)));
  derivativeBytes += derivative.bytes;
}

let seasonal = await readFile(join(root, 'src/seasonal.js'), 'utf8');
let rewritten = 0;
for (const name of flatNames) {
  const from = `'./assets/${name}'`;
  const to = `'./assets/${name.replace(/\.png$/, '.webp')}'`;
  const count = seasonal.split(from).length - 1;
  if (count !== 1) throw Error(`Expected one import for ${name}, found ${count}`);
  seasonal = seasonal.split(from).join(to);
  rewritten += count;
}
await writeFile(join(root, 'src/seasonal.js'), seasonal);

console.log(`Archived ${originals.length} originals (${(originalBytes / 1024 / 1024).toFixed(1)} MiB)`);
console.log(`Wrote derivatives (${(derivativeBytes / 1024 / 1024).toFixed(1)} MiB) and rewrote ${rewritten} imports`);
console.log(`Archive: ${archive}`);
console.log('Check the site, then run npm run check:assets. Roll back with npm run assets:restore -- "<archive>".');
