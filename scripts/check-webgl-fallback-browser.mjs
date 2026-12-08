import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const base = process.env.PREVIEW_URL || 'http://localhost:4175';
const pages = [
  ['cylinders', '/cylinders/'],
  ['hooks', '/hooks/'],
  ['ornaments', '/ornaments/'],
  ['games', '/games/'],
  ['crochet', '/crochet/'],
  ['seeds', '/seeds/'],
  ['pegboards', '/pegboards/'],
  ['mounts', '/mounts/'],
];

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
});

try {
  for (const [name, path] of pages) {
    const page = await browser.newPage({viewport: {width: 1280, height: 900}});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));

    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (String(type).includes('webgl')) return null;
        return original.call(this, type, ...args);
      };
    });

    await page.goto(base + path, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(
      () => document.querySelector('#model-preview')?.textContent.includes('3D preview needs WebGL'),
      null,
      {timeout: 30000},
    );
    assert.deepEqual(errors, [], `${name} raised a page error`);

    if (name === 'hooks') {
      await page.waitForFunction(() => {
        const button = document.querySelector('#stl');
        return button && !button.disabled;
      }, null, {timeout: 90000});

      const download = page.waitForEvent('download', {timeout: 90000});
      await page.click('#stl');
      const file = await download;
      assert.equal(await file.failure(), null);
      assert.deepEqual(errors, [], 'hooks raised an error during generation/download');
    }

    console.log(`${name}: fallback shown${name === 'hooks' ? '; download works' : ''}`);
    await page.close();
  }
  console.log('WebGL fallback checks passed.');
} finally {
  await browser.close();
}
