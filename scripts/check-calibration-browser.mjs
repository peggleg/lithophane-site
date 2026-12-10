import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport: {width: 1200, height: 1000}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://localhost:4175/lithophane/');
  assert.equal(await page.locator('#calibration').isVisible(), true);
  assert.equal(await page.locator('#calibration').textContent(), 'Calibration pack');
  assert.equal(await page.locator('#calibration').evaluate(el => Boolean(el.closest('.export'))), true);
  for (const [printer, label] of [['a1-mini', 'A1 mini'], ['256', 'Bambu A1']]) {
    await page.selectOption('#printer-size', printer);
    const pending = page.waitForEvent('download');
    await page.click('#calibration');
    const download = await pending;
    assert.equal(download.suggestedFilename(), `lithophane-calibration-${printer}.zip`);
    const bytes = await fs.readFile(await download.path()), entries = unzip(bytes);
    assert.deepEqual(Object.keys(entries).sort(), ['CALIBRATION-GUIDE.txt', 'PRINT-SETTINGS.json', 'clearance-ladder.stl', 'clearance-tab.stl', 'light-ladder.stl']);
    assert.match(new TextDecoder().decode(entries['CALIBRATION-GUIDE.txt']), new RegExp(label));
    await page.waitForFunction(() => document.querySelector('#calibration').disabled === false);
  }
  await page.addInitScript(() => {
    const Native = window.Worker;
    window.Worker = class extends Native {
      postMessage(message, ...args) {
        if (message && message.printer && !message.action) {
          setTimeout(() => { try { super.postMessage(message, ...args); } catch {} }, 1500);
          return;
        }
        super.postMessage(message, ...args);
      }
    };
  });
  await page.goto('http://localhost:4175/lithophane/');
  let downloaded = false;
  page.on('download', () => { downloaded = true; });
  await page.click('#calibration');
  await page.waitForFunction(() => !document.querySelector('#cancel').hidden);
  await page.click('#cancel');
  await page.waitForFunction(() => document.querySelector('#export-status').textContent.includes('Calibration cancelled'));
  await page.waitForTimeout(2000);
  assert.equal(downloaded, false);
  assert.equal(await page.locator('#calibration').isEnabled(), true);
  assert.equal(await page.locator('#cancel').isHidden(), true);

  await page.setViewportSize({width: 390, height: 850});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('#calibration').isVisible(), true);
  assert.deepEqual(errors, []);
  console.log('Calibration pack downloaded for both printers with three STLs, guide and settings; 390 px layout passed.');
} finally {
  await browser.close();
}

function unzip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), files = {};
  for (let i = 0; view.getUint32(i, true) === 0x04034b50;) {
    const size = view.getUint32(i + 18, true), nameLength = view.getUint16(i + 26, true), extraLength = view.getUint16(i + 28, true), start = i + 30 + nameLength + extraLength;
    files[new TextDecoder().decode(bytes.slice(i + 30, i + 30 + nameLength))] = bytes.slice(start, start + size);
    i = start + size;
  }
  return files;
}
