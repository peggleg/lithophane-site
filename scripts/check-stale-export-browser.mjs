import {chromium} from 'playwright';
import assert from 'node:assert/strict';

// Deliver an export response after a settings change, then assert it is ignored.
const delayedExport = () => {
  const NativeWorker = window.Worker;
  window.Worker = class extends NativeWorker {
    postMessage(message, ...rest) {
      if (message?.action === 'export') {
        setTimeout(() => this.onmessage?.({data: {chunks: [new Uint8Array([0x50, 0x4b, 3, 4])]}}), 900);
        return;
      }
      super.postMessage(message, ...rest);
    }
  };
};

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
try {
  for (const {path, change} of [
    {path: '/desk/', change: page => page.fill('#width', '155')},
    {path: '/bathroom/', change: page => page.fill('#width', '155')},
    {path: '/keyrings/', change: page => page.fill('#line1', 'STALE')},
  ]) {
    const page = await browser.newPage({viewport: {width: 1200, height: 1000}});
    await page.addInitScript(delayedExport);
    await page.goto(`http://localhost:4175${path}`);
    await page.waitForFunction(() => document.querySelector('#feedback')?.textContent.startsWith('Design ready'), null, {timeout: 90000});
    const downloads = [];
    page.on('download', download => downloads.push(download));
    await page.click('#stl');
    await change(page);
    await page.waitForTimeout(1400);
    assert.equal(downloads.length, 0, `${path} downloaded stale export chunks`);
    assert.ok(!(await page.locator('#export-status').textContent()).startsWith('Downloaded'), `${path} reported a stale download`);
    await page.close();
  }
  console.log('Late export messages are ignored after a settings change on desk, bathroom and keyrings.');
} finally {
  await browser.close();
}
