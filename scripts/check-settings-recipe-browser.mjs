import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
const dir = await fs.mkdtemp(join(tmpdir(), 'recipe-check-'));
const write = async (name, value) => {
  const path = join(dir, name);
  await fs.writeFile(path, value);
  return path;
};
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
  await page.fill('#min', '1');
  await page.fill('#max', '4');
  await page.selectOption('#crop', 'contain');
  const setValue = (id, value) => page.locator(`#${id}`).evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); }, value);
  await setValue('zoom', '150');
  await setValue('panx', '40');
  await setValue('pany', '60');
  await page.fill('#brightness', '12');
  await page.fill('#contrast', '8');
  await page.locator('#overlap').evaluate(el => { el.value = '2'; });
  await page.locator('#clearance').evaluate(el => { el.value = 'side'; });
  const pending = page.waitForEvent('download');
  await page.click('#recipe-save');
  const download = await pending;
  assert.match(download.suggestedFilename(), /^lithophane-settings-\d{4}-\d{2}-\d{2}\.json$/);
  const recipePath = await download.path();
  const recipe = JSON.parse(await fs.readFile(recipePath, 'utf8'));
  assert.equal(recipe.format, 'design-studio-recipe');
  assert.equal(recipe.version, 1);
  assert.equal(recipe.page, 'lithophane');
  assert.equal(recipe.settings['printer-size'], '256');
  assert.equal(recipe.settings.frame, 'custom');
  assert.equal(recipe.settings.width, '120');
  assert.equal(recipe.settings.height, '100');
  assert.equal(recipe.settings.min, '1');
  assert.equal(recipe.settings.max, '4');
  assert.equal(recipe.settings.detail, '0.1');
  assert.equal(recipe.settings.crop, 'contain');
  assert.equal(recipe.settings.zoom, '150');
  assert.equal(recipe.settings.panx, '40');
  assert.equal(recipe.settings.pany, '60');
  assert.equal(recipe.settings.brightness, '12');
  assert.equal(recipe.settings.contrast, '8');
  assert.equal(recipe.settings.invert, true);
  assert.equal(recipe.settings.overlap, '2');
  assert.equal(recipe.settings.clearance, 'side');
  assert.ok(!('photo' in recipe.settings));
  assert.ok(!('overlay' in recipe.settings));

  await page.reload();
  await page.setInputFiles('#recipe-file', recipePath);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded'));
  assert.equal(await page.inputValue('#printer-size'), '256');
  assert.equal(await page.getAttribute('#width', 'max'), '256');
  assert.equal(await page.inputValue('#frame'), 'custom');
  assert.equal(await page.inputValue('#width'), '120');
  assert.equal(await page.inputValue('#height'), '100');
  assert.equal(await page.inputValue('#min'), '1');
  assert.equal(await page.inputValue('#max'), '4');
  assert.equal(await page.inputValue('#detail'), '0.1');
  assert.equal(await page.inputValue('#crop'), 'contain');
  assert.equal(await page.inputValue('#zoom'), '150');
  assert.equal(await page.inputValue('#panx'), '40');
  assert.equal(await page.inputValue('#pany'), '60');
  assert.equal(await page.inputValue('#brightness'), '12');
  assert.equal(await page.inputValue('#contrast'), '8');
  assert.equal(await page.locator('#invert').isChecked(), true);
  assert.equal(await page.inputValue('#overlap'), '2');
  assert.equal(await page.inputValue('#clearance'), 'side');

  const wrong = await write('wrong-page.json', JSON.stringify({format: 'design-studio-recipe', version: 1, page: 'desk', settings: {width: '99'}}));
  await page.setInputFiles('#recipe-file', wrong);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('not lithophane'));
  assert.equal(await page.inputValue('#width'), '120');

  const badFrame = await write('bad-frame.json', JSON.stringify({format: 'design-studio-recipe', version: 1, page: 'lithophane', settings: {frame: 'nope'}}));
  await page.setInputFiles('#recipe-file', badFrame);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('frame'));
  assert.equal(await page.inputValue('#frame'), 'custom');

  const malformed = await write('malformed.json', '{');
  await page.setInputFiles('#recipe-file', malformed);
  await page.waitForFunction(() => /invalid JSON/i.test(document.querySelector('#recipe-status').textContent));
  assert.equal(await page.inputValue('#width'), '120');

  const oversized = await write('oversized.json', 'x'.repeat(65 * 1024));
  await page.setInputFiles('#recipe-file', oversized);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('64 KiB'));
  assert.equal(await page.inputValue('#width'), '120');

  await page.setViewportSize({width: 390, height: 850});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('#recipe-save').isVisible(), true);
  assert.equal(await page.locator('#recipe-load').isVisible(), true);
  assert.deepEqual(errors, []);
  console.log('Lithophane recipe saved, reloaded, rejected invalid files and fits a 390 px viewport.');
} finally {
  await browser.close();
  await fs.rm(dir, {recursive: true, force: true});
}
