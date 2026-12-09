import {createHash} from 'node:crypto';
import {copyFile, readFile, rm, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const root = process.cwd();
const archive = resolve(process.argv[2] || process.env.ASSET_ARCHIVE_DIR || '');
if (!archive) throw Error('Pass the archive directory, or set ASSET_ARCHIVE_DIR.');
const manifest = JSON.parse(await readFile(join(archive, 'manifest.json'), 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

for (const entry of manifest.files) {
  const archived = await readFile(join(archive, 'files', entry.path));
  if (hash(archived) !== entry.sha256) throw Error(`Archive verification failed: ${entry.path}`);
}

for (const entry of manifest.files) {
  await copyFile(join(archive, 'files', entry.path), join(root, entry.path));
  if (entry.path.endsWith('.png')) await rm(join(root, entry.path.replace(/\.png$/, '.webp')), {force: true});
}
await copyFile(join(archive, 'source/seasonal.js'), join(root, 'src/seasonal.js'));

for (const entry of manifest.files) {
  const restored = await readFile(join(root, entry.path));
  if (hash(restored) !== entry.sha256 || restored.length !== entry.bytes || (await stat(join(root, entry.path))).size !== entry.bytes) {
    throw Error(`Restore verification failed: ${entry.path}`);
  }
}
console.log(`Restored ${manifest.files.length} originals from ${archive}`);
