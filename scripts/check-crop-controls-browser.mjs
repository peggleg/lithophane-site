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

  const cropState = async () => [
    await page.inputValue('#rotation'),
    await page.locator('#mirror-x').isChecked(),
    await page.locator('#mirror-y').isChecked(),
    await page.locator('#lock-aspect').isChecked(),
    await page.inputValue('#zoom'),
    await page.inputValue('#panx'),
    await page.inputValue('#pany'),
  ];
  const neutral = ['0', false, false, false, '100', '50', '50'];
  const loadRecipe = async (settings, status = /^Settings loaded\./) => {
    await page.setInputFiles('#recipe-file', {
      name: 'crop-recipe.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({...recipe, settings})),
    });
    await page.waitForFunction(() => document.querySelector('#recipe-file').value === '');
    assert.match(await page.locator('#recipe-status').textContent(), status);
  };
  const uploadPhoto = async (file = photo) => {
    await page.setInputFiles('#photo', file);
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
  };
  const failures = [];
  const check = async (name, run) => {
    await page.click('#reset');
    try { await run(); }
    catch (error) { failures.push(new Error(name, {cause: error})); }
  };

  await check('invalid rotations are rejected without changing the current recipe', async () => {
    await loadRecipe(recipe.settings);
    for (const rotation of ['45', 'abc']) {
      await loadRecipe({...recipe.settings, rotation, width: '80'}, /Could not load recipe: .*rotation/i);
      assert.equal(await page.inputValue('#width'), '60');
      assert.equal(await page.locator('#rotation-value').textContent(), '90°');
    }
  });

  await check('old recipes restore neutral transforms and byte-identical STL', async () => {
    await uploadPhoto();
    await loadRecipe({...recipe.settings, 'mirror-y': true});
    assert.deepEqual(await cropState(), ['90', true, true, false, '100', '50', '50']);
    const {rotation, 'mirror-x': mirrorX, 'mirror-y': mirrorY, ...oldSettings} = recipe.settings;
    await loadRecipe(oldSettings);
    assert.deepEqual(await cropState(), neutral);
    assert.deepEqual(await downloadStl('old-recipe'), beforeStl);
  });

  await check('explicit frame and orientation changes clear transforms and aspect lock', async () => {
    await uploadPhoto();
    await page.click('#rotate-right');
    await page.check('#mirror-x');
    await page.check('#mirror-y');
    await page.check('#lock-aspect');
    await page.selectOption('#frame', 'custom');
    assert.deepEqual(await cropState(), neutral);
    await page.click('#rotate-right');
    await page.check('#mirror-x');
    await page.check('#lock-aspect');
    await page.locator('[data-orientation="landscape"]').click();
    assert.deepEqual(await cropState(), neutral);
    await page.click('#rotate-right');
    await page.check('#mirror-y');
    await page.check('#lock-aspect');
    await page.click('#choose-lantern');
    assert.deepEqual(await cropState(), neutral);
    await page.selectOption('#frame', 'custom');
  });

  await check('first upload restores recipe crop once and clears the aspect lock', async () => {
    await loadRecipe({...recipe.settings, 'mirror-y': true, zoom: '175', panx: '25', pany: '75'});
    await page.check('#lock-aspect');
    await uploadPhoto();
    assert.deepEqual(await cropState(), ['90', true, true, false, '175', '25', '75']);
    await page.check('#lock-aspect');
    await uploadPhoto({
      name: 'replacement.png', mimeType: 'image/png', buffer: await fs.readFile(photo),
    });
    assert.deepEqual(await cropState(), neutral);
  });

  await check('seasonal artwork consumes the pending recipe crop', async () => {
    await loadRecipe(recipe.settings);
    await page.check('#lock-aspect');
    await page.locator('#seasonal-collections [data-seasonal]').first().click();
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    assert.deepEqual(await cropState(), neutral);
    await page.click('#rotate-right');
    await page.check('#mirror-y');
    await page.check('#lock-aspect');
    await uploadPhoto();
    assert.deepEqual(await cropState(), neutral);
  });

  await check('aspect lock rejects blank and nonpositive dimensions', async () => {
    for (const width of ['', '0']) {
      await page.fill('#width', width);
      // Checking can immediately revert the checkbox, so use click rather than check.
      await page.click('#lock-aspect');
      assert.equal(await page.locator('#lock-aspect').isChecked(), false);
    }
  });

  await check('blank and invalid edits preserve the other locked dimension', async () => {
    await page.fill('#width', '60');
    await page.fill('#height', '40');
    await page.check('#lock-aspect');
    await page.fill('#width', '');
    assert.equal(await page.inputValue('#height'), '40');
    await page.fill('#width', '60');
    await page.fill('#height', '0');
    assert.equal(await page.inputValue('#width'), '60');
    await page.fill('#height', '30');
    assert.equal(await page.inputValue('#width'), '45');
  });

  await check('rotated exact fit does not warn about cropping', async () => {
    await uploadPhoto();
    await page.fill('#width', '80');
    await page.fill('#height', '120');
    await page.click('#rotate-right');
    assert.doesNotMatch(await page.locator('#feedback').textContent(), /The photo is cropped/);
    await page.click('#zoom-in');
    assert.match(await page.locator('#feedback').textContent(), /The photo is cropped/);
  });

  await check('custom size shrinks below fill and stretch/fit modes lock the size slider', async () => {
    await uploadPhoto();
    await page.fill('#width', '60');
    await page.fill('#height', '40');
    const filled = await page.evaluate(() => document.querySelector('#preview').toDataURL());
    await page.selectOption('#crop', 'custom');
    await page.evaluate(() => { const z = document.querySelector('#zoom'); z.value = '50'; z.dispatchEvent(new Event('input', {bubbles: true})); });
    await page.waitForFunction(() => document.querySelector('#zoom-value').textContent === '50%');
    assert.equal(await page.inputValue('#crop'), 'custom');
    assert.equal(await page.locator('#zoom-out').isDisabled(), false);
    const corner = await page.evaluate(() => { const c = document.querySelector('#preview'), x = c.getContext('2d').getImageData(2, 2, 1, 1).data; return [x[0], x[1], x[2]]; });
    assert.deepEqual(corner, [255, 225, 174], 'shrunken photo leaves a white margin');
    const shrunk = await page.evaluate(() => document.querySelector('#preview').toDataURL());
    assert.notEqual(shrunk, filled);
    await page.selectOption('#crop', 'stretch');
    assert.equal(await page.locator('#zoom').isDisabled(), true);
    assert.equal(await page.locator('#panx').isDisabled(), true);
    assert.notEqual(await page.evaluate(() => document.querySelector('#preview').toDataURL()), shrunk);
    await page.selectOption('#crop', 'contain');
    assert.equal(await page.locator('#zoom').isDisabled(), true);
    await page.click('#reset-crop');
    assert.equal(await page.inputValue('#crop'), 'cover');
    assert.equal(await page.inputValue('#zoom'), '100');
  });

  if (failures.length) throw new AggregateError(failures, 'Crop controls regressions');
  await uploadPhoto();
  await page.setViewportSize({width: 390, height: 850});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  for (const id of ['rotate-left', 'rotate-right', 'rotation-value', 'mirror-x', 'mirror-y', 'lock-aspect'])
    assert.equal(await page.locator(`#${id}`).isVisible(), true, id);
  assert.deepEqual(errors, []);
  console.log('Crop controls: rotation, mirrors, aspect lock, recipe validation and compatibility, frame/photo/sample transitions, crop warning, reset and 390 px layout passed.');
} finally {
  await browser.close();
  await fs.rm(dir, {recursive: true, force: true});
}
