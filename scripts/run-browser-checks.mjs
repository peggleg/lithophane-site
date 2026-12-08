import {spawnSync} from 'node:child_process';
import {readdirSync, readFileSync} from 'node:fs';

const all = process.argv.includes('--all');
const selected = all
  ? readdirSync('scripts')
      .filter(name => name.startsWith('check-') && name.endsWith('.mjs'))
      .filter(name => /from\s*['"]playwright['"]/.test(readFileSync(`scripts/${name}`, 'utf8')))
      // shortcut: only checks that use the standard 4175 preview; seasonal/alternate-port builds have their own servers
      .filter(name => {
        const source = readFileSync(`scripts/${name}`, 'utf8');
        return /localhost:4175|PREVIEW_URL/.test(source) && !/:41(7[6-9]|8\d)/.test(source);
      })
      .sort()
      .map(name => `scripts/${name}`)
  : process.argv.slice(2);

if (!selected.length) {
  console.error('No browser checks selected.');
  process.exit(1);
}

const failed = [];
for (const script of selected) {
  console.log(`\n=== ${script} ===`);
  const result = spawnSync(process.execPath, [script], {stdio: 'inherit', env: process.env});
  if (result.error) {
    console.error(result.error);
    failed.push(script);
  } else if (result.status !== 0) {
    console.error(`FAILED: ${script}`);
    failed.push(script);
  }
}

if (failed.length) {
  console.error(`\n${failed.length} browser check(s) failed:`);
  for (const script of failed) console.error(`- ${script}`);
  process.exit(1);
}
console.log(`\n${selected.length} browser check(s) passed.`);
