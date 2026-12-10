import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
const dir = await fs.mkdtemp(join(tmpdir(), 'print-pack-'));
const photo = join(dir, 'photo.png');
await fs.writeFile(photo, await sharp({create: {width: 8, height: 8, channels: 3, background: {r: 128, g: 128, b: 128}}}).png().toBuffer());
try {
  const page = await browser.newPage({viewport: {width: 1200, height: 1000}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { window.showSaveFilePicker = undefined; });
  await page.goto('http://localhost:4175/lithophane/');
  assert.equal(await page.locator('#print-pack').isDisabled(), true);
  await page.setInputFiles('#photo', photo);
  await page.waitForFunction(() => !document.querySelector('#stl').disabled);
  assert.equal(await page.locator('#print-pack').isVisible(), true);
  assert.equal(await page.locator('#print-pack').evaluate(el => Boolean(el.closest('.export'))), true);
  await page.fill('#width', '60');
  await page.fill('#height', '40');
  await page.selectOption('#detail', '0.5');
  const startPack = async name => {
    const pending = page.waitForEvent('download');
    await page.click('#print-pack');
    await page.locator('#save-dialog').waitFor({state: 'visible'});
    await page.fill('#save-name', name);
    await page.click('#save-dialog button[value="save"]');
    return pending;
  };
  for (const [printer, label] of [['a1-mini', 'A1 mini'], ['256', 'Bambu A1']]) {
    await page.selectOption('#printer-size', printer);
    const download = await startPack('pack-test');
    assert.match(download.suggestedFilename(), /^pack-test-60x40x3mm\.zip$/);
    const files = unzip(await fs.readFile(await download.path()));
    assert.deepEqual(Object.keys(files).sort(), ['LICENCE.txt', 'PRINT-GUIDE.txt', 'PRINT-PACK.json', 'SETTINGS-RECIPE.json', 'lithophane-panel.3mf', 'lithophane-panel.stl']);
    const metadata = JSON.parse(new TextDecoder().decode(files['PRINT-PACK.json']));
    assert.equal(metadata.packVersion, 2);
    assert.equal(metadata.printer, printer);
    assert.equal(metadata.panel.width, 60);
    assert.equal(metadata.panel.height, 40);
    assert.equal(metadata.frame, 'custom');
    assert.equal(metadata.frameUrl, 'https://makerworld.com/en/@peggleg');
    assert.equal(JSON.parse(new TextDecoder().decode(files['SETTINGS-RECIPE.json'])).format, 'design-studio-recipe');
    assert.match(new TextDecoder().decode(files['PRINT-GUIDE.txt']), /LITHOPHANE/);
    assert.match(new TextDecoder().decode(files['PRINT-GUIDE.txt']), new RegExp(label));
    for (const [name, bytes] of Object.entries(files)) if (/\.(txt|json)$/.test(name)) assert.ok(!new TextDecoder().decode(bytes).includes('photo.png'), name);
  }
  await page.addInitScript(() => {
    const Native = window.Worker;
    window.Worker = class extends Native {
      postMessage(message, ...args) {
        if (message && message.format === 'pack') {
          setTimeout(() => { try { super.postMessage(message, ...args); } catch {} }, 1500);
          return;
        }
        super.postMessage(message, ...args);
      }
    };
  });
  await page.goto('http://localhost:4175/lithophane/');
  await page.setInputFiles('#photo', photo);
  await page.waitForFunction(() => !document.querySelector('#stl').disabled);
  let cancelledDownload = false;
  page.on('download', () => { cancelledDownload = true; });
  await page.click('#print-pack');
  await page.locator('#save-dialog').waitFor({state: 'visible'});
  await page.fill('#save-name', 'cancel-pack');
  await page.click('#save-dialog button[value="save"]');
  await page.waitForFunction(() => !document.querySelector('#cancel').hidden);
  await page.click('#cancel');
  await page.waitForFunction(() => document.querySelector('#export-status').textContent.includes('Export cancelled'));
  await page.waitForTimeout(2000);
  assert.equal(cancelledDownload, false);
  assert.equal(await page.locator('#print-pack').isEnabled(), true);
  assert.equal(await page.locator('#cancel').isHidden(), true);
  await page.setViewportSize({width: 390, height: 850});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('#print-pack').isVisible(), true);
  assert.deepEqual(errors, []);
  console.log('Print pack downloaded for both printers with six entries; cancel and 390 px layout passed.');
} finally {
  await browser.close();
  await fs.rm(dir, {recursive: true, force: true});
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
