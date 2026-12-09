import {execFileSync} from 'node:child_process';
import {statSync} from 'node:fs';

const limit = 500 * 1024 * 1024;
const files = execFileSync('git', ['ls-files', '-z'], {maxBuffer: 64 * 1024 * 1024})
  .toString()
  .split('\0')
  .filter(Boolean)
  .map(path => ({path, bytes: statSync(path).size}));
const total = files.reduce((sum, file) => sum + file.bytes, 0);
const largest = files.sort((a, b) => b.bytes - a.bytes).slice(0, 5);
console.log(`Tracked repository size: ${(total / 1024 / 1024).toFixed(1)} MiB`);
for (const file of largest) console.log(`${(file.bytes / 1024 / 1024).toFixed(1)} MiB  ${file.path}`);
if (total > limit) {
  console.error(`Asset budget exceeded: ${(total / 1024 / 1024).toFixed(1)} MiB > ${(limit / 1024 / 1024).toFixed(0)} MiB.`);
  process.exit(1);
}
