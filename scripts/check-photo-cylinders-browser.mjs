import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}), args: ['--no-sandbox', '--enable-unsafe-swiftshader']});
const dir = await fs.mkdtemp(join(tmpdir(), 'photo-cylinders-'));
async function quadrantPhoto(name, a, b, c, d) {
  const width = 160, height = 120, data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const value = y < height / 2 ? (x < width / 2 ? a : b) : (x < width / 2 ? c : d);
    const i = (y * width + x) * 3;
    data[i] = value; data[i + 1] = value; data[i + 2] = value;
  }
  const file = join(dir, name);
  await fs.writeFile(file, await sharp(data, {raw: {width, height, channels: 3}}).png().toBuffer());
  return file;
}
const photo1 = await quadrantPhoto('one.png', 30, 90, 150, 220);
const photo2 = await quadrantPhoto('two.png', 220, 160, 80, 20);
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 1100}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { window.showSaveFilePicker = undefined; });
  await page.goto('http://localhost:4175/cylinders/');
  const ready = () => page.waitForFunction(() => document.querySelector('#feedback').textContent.startsWith('Design ready'), null, {timeout: 90000});
  await ready();
  assert.equal(await page.locator('#photo-controls').isHidden(), true);
  await page.selectOption('#source-mode', 'photo');
  assert.equal(await page.locator('#catalogue-controls').isHidden(), true);
  assert.equal(await page.locator('#photo-controls').isVisible(), true);
  assert.match(await page.locator('#feedback').textContent(), /Add at least one photo/);
  assert.equal(await page.locator('#cylinder-stl').isDisabled(), true);

  await page.setInputFiles('#photo-1', photo1);
  await ready();
  assert.match(await page.locator('#photo-name-1').textContent(), /one\.png/);
  assert.match(await page.locator('#seam-status').textContent(), /boundary difference 0\/255/);
  const singleCrop = await page.locator('#panorama').evaluate(c => c.toDataURL());
  const downloadStl = async () => {
    const pending = page.waitForEvent('download');
    await page.click('#cylinder-stl');
    const download = await pending;
    assert.equal(await download.failure(), null);
    return fs.readFile(await download.path());
  };
  const stlCrop = await downloadStl();
  assert.ok(stlCrop.length > 1000);

  await page.setInputFiles('#photo-2', photo2);
  await ready();
  const twoCrop = await page.locator('#panorama').evaluate(c => c.toDataURL());
  assert.notEqual(twoCrop, singleCrop);

  await page.selectOption('#photo-wrap', 'mirror');
  await ready();
  const mirror = await page.locator('#panorama').evaluate(c => c.toDataURL());
  assert.notEqual(mirror, twoCrop);
  const stlMirror = await downloadStl();
  assert.ok(!stlMirror.equals(stlCrop));

  assert.equal(await page.locator('#photo-adjust-1').isVisible(), true);
  await page.selectOption('#photo-mode-1', 'stretch');
  await ready();
  assert.equal(await page.locator('#photo-size-1').isDisabled(), true);
  const stretched = await page.locator('#panorama').evaluate(c => c.toDataURL());
  assert.notEqual(stretched, mirror);
  await page.selectOption('#photo-mode-1', 'custom');
  await page.evaluate(() => { const s = document.querySelector('#photo-size-1'); s.value = '40'; s.dispatchEvent(new Event('input', {bubbles: true})); });
  await ready();
  assert.equal(await page.locator('#photo-mode-1').inputValue(), 'custom');
  assert.equal(await page.locator('#photo-size-value-1').textContent(), '40%');
  const corner = await page.evaluate(() => { const c = document.querySelector('#panorama'), x = c.getContext('2d').getImageData(1, 1, 1, 1).data; return [x[0], x[1], x[2]]; });
  assert.ok(corner[0] < 200, `shrunken segment edge-fills instead of leaving a white band (got ${corner[0]})`);
  const shrunk = await page.locator('#panorama').evaluate(c => c.toDataURL());
  assert.notEqual(shrunk, stretched);
  const stlShrunk = await downloadStl();
  assert.ok(!stlShrunk.equals(stlMirror));
  const guidePending = page.waitForEvent('download');
  await page.click('#print-guide');
  const guideText = await fs.readFile(await (await guidePending).path(), 'utf8');
  assert.match(guideText, /photo 1 custom 40% \(pan 50%\/50%\)/);

  const pendingDownload = page.waitForEvent('download');
  await page.click('#panorama-download');
  const panoramaDownload = await pendingDownload;
  assert.match(panoramaDownload.suggestedFilename(), /my-photo-seamless-landscape\.png$/);
  const panoramaMeta = await sharp(await fs.readFile(await panoramaDownload.path())).metadata();
  assert.equal(panoramaMeta.width, 1536);
  assert.equal(panoramaMeta.height, 512);

  await page.click('#photo-remove-2');
  await ready();
  await page.fill('#height', '150');
  await ready();
  assert.match(await page.locator('#seam-status').textContent(), /boundary difference 0\/255/);
  const tallStl = await downloadStl();
  assert.ok(tallStl.length > 1000);
  const singleMirror = await page.locator('#panorama').evaluate(c => c.toDataURL());
  assert.notEqual(singleMirror, mirror);
  await page.click('#photo-remove-1');
  await page.waitForFunction(() => document.querySelector('#feedback').textContent.includes('Add at least one photo'));
  assert.equal(await page.locator('#cylinder-stl').isDisabled(), true);

  await page.selectOption('#source-mode', 'catalogue');
  await ready();
  assert.equal(await page.locator('#catalogue-controls').isVisible(), true);
  await page.setViewportSize({width: 390, height: 850});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('Photo cylinders: one/two photos, crop and mirror wraps, panorama/STL downloads, removal, catalogue return and 390 px layout passed.');
} finally {
  await browser.close();
  await fs.rm(dir, {recursive: true, force: true});
}
