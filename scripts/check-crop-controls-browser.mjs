import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}), args: ['--no-sandbox', '--enable-unsafe-swiftshader']});
const base = 'http://localhost:4175/lithophane/';
const dir = await fs.mkdtemp(join(tmpdir(), 'crop-controls-'));
const raw = Buffer.alloc(120 * 80 * 3);
for (let y = 0; y < 80; y++) for (let x = 0; x < 120; x++) {
  const value = x < 60 ? (y < 40 ? 0 : 170) : (y < 40 ? 85 : 255);
  const offset = (y * 120 + x) * 3;
  raw[offset] = raw[offset + 1] = raw[offset + 2] = value;
}
const photo = join(dir, 'photo.png');
await fs.writeFile(photo, await sharp(raw, {raw: {width: 120, height: 80, channels: 3}}).png().toBuffer());
try {
  const context = await browser.newContext({viewport: {width: 1200, height: 1000}, acceptDownloads: true});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => { window.showSaveFilePicker = undefined; });
  const downloadStl = async name => {
    const pending = page.waitForEvent('download');
    await page.click('#stl');
    await page.locator('#save-dialog').waitFor({state: 'visible'});
    await page.fill('#save-name', name);
    await page.click('#save-dialog button[value="save"]');
    const download = await pending;
    assert.equal(await download.failure(), null);
    return fs.readFile(await download.path());
  };
  await page.goto(base);
  assert.equal(await page.locator('#rotate-left').count(), 1);
  assert.equal(await page.locator('#rotate-right').isDisabled(), true);
  assert.equal(await page.locator('#rotate-left').isDisabled(), true);
  assert.equal(await page.locator('#mirror-x').isDisabled(), true);
  assert.equal(await page.locator('#mirror-y').isDisabled(), true);
  assert.equal(await page.locator('#lock-aspect').isDisabled(), false);
  await page.setInputFiles('#photo', photo);
  await page.fill('#width', '60');
  await page.fill('#height', '40');
  await page.selectOption('#detail', '1');
  await page.waitForFunction(() => !document.querySelector('#stl').disabled);

  const beforePreview = await page.evaluate(() => document.querySelector('#preview').toDataURL());
  const beforeStl = await downloadStl('before-rotation');
  await page.click('#rotate-right');
  await page.waitForFunction(() => document.querySelector('#rotation').value === '90');
  assert.equal(await page.inputValue('#rotation'), '90');
  assert.equal(await page.locator('#rotation-value').textContent(), '90°');
  const afterPreview = await page.evaluate(() => document.querySelector('#preview').toDataURL());
  assert.notEqual(afterPreview, beforePreview);
  const rotatedStl = await downloadStl('after-rotation');
  assert.notDeepEqual(rotatedStl, beforeStl);

  await page.check('#mirror-x');
  const mirroredStl = await downloadStl('after-mirror');
  assert.notDeepEqual(mirroredStl, rotatedStl);

  const summaryPending = page.waitForEvent('download');
  await page.click('#summary');
  const summaryText = await fs.readFile(await (await summaryPending).path(), 'utf8');
  assert.ok(summaryText.includes('rotation 90°'));
  assert.ok(summaryText.includes('mirror horizontal'));

  await page.fill('#width', '60');
  await page.fill('#height', '40');
  await page.check('#lock-aspect');
  await page.fill('#width', '90');
  assert.equal(await page.inputValue('#height'), '60');
  await page.fill('#height', '30');
  assert.equal(await page.inputValue('#width'), '45');
  await page.uncheck('#lock-aspect');
  await page.fill('#width', '70');
  assert.equal(await page.inputValue('#height'), '30');

  await page.fill('#width', '105');
  await page.fill('#height', '148');
  await page.check('#lock-aspect');
  await page.fill('#width', '170');
  await page.waitForFunction(() => document.querySelector('#stl').disabled);
  assert.match(await page.locator('#feedback').textContent(), /Use panel sizes of 20–170 mm/);

  await page.uncheck('#lock-aspect');
  await page.fill('#width', '60');
  await page.fill('#height', '40');
  if ((await page.inputValue('#rotation')) !== '90') await page.click('#rotate-right');
  if (!(await page.locator('#mirror-x').isChecked())) await page.check('#mirror-x');
  const recipePending = page.waitForEvent('download');
  await page.click('#recipe-save');
  const recipe = JSON.parse(await fs.readFile(await (await recipePending).path(), 'utf8'));
  assert.equal(recipe.settings.rotation, '90');
  assert.equal(recipe.settings['mirror-x'], true);
  assert.equal(recipe.settings['mirror-y'], false);
  assert.ok(!('lock-aspect' in recipe.settings));

  await page.click('#reset-crop');
  assert.equal(await page.inputValue('#rotation'), '0');
  assert.equal(await page.locator('#mirror-x').isChecked(), false);
  assert.equal(await page.locator('#mirror-y').isChecked(), false);
  assert.equal(await page.inputValue('#zoom'), '100');

  await page.setViewportSize({width: 390, height: 850});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  for (const id of ['rotate-left', 'rotate-right', 'rotation-value', 'mirror-x', 'mirror-y', 'lock-aspect'])
    assert.equal(await page.locator(`#${id}`).isVisible(), true, id);
  assert.deepEqual(errors, []);
  console.log('Crop controls: rotation, mirror, aspect lock, recipe, reset and 390 px layout passed.');
} finally {
  await browser.close();
  await fs.rm(dir, {recursive: true, force: true});
}
