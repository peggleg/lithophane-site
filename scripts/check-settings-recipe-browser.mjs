import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport: {width: 1200, height: 1000}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://localhost:4175/lithophane/');
  assert.equal(await page.locator('#recipe-save').isVisible(), true);
  await page.selectOption('#printer-size', '256');
  await page.fill('#width', '120');
  await page.fill('#height', '100');
  await page.selectOption('#detail', '0.1');
  await page.check('#invert');
  const pending = page.waitForEvent('download');
  await page.click('#recipe-save');
  const download = await pending;
  assert.match(download.suggestedFilename(), /^lithophane-settings-\d{4}-\d{2}-\d{2}\.json$/);
  const recipe = JSON.parse(await fs.readFile(await download.path(), 'utf8'));
  assert.equal(recipe.format, 'design-studio-recipe');
  assert.equal(recipe.version, 1);
  assert.equal(recipe.page, 'lithophane');
  assert.equal(recipe.settings['printer-size'], '256');
  assert.equal(recipe.settings.width, '120');
  assert.equal(recipe.settings.invert, true);
  assert.ok(!('photo' in recipe.settings));
  assert.ok(!('overlay' in recipe.settings));
  assert.deepEqual(errors, []);
  console.log('Lithophane recipe saved with the expected schema and no photo/overlay fields.');
} finally {
  await browser.close();
}
