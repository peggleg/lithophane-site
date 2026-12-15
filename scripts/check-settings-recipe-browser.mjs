import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';

const browser = await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
const base = 'http://localhost:4175/lithophane/';
const dir = await fs.mkdtemp(join(tmpdir(), 'recipe-check-'));
const write = async (name, value) => {
  const path = join(dir, name);
  await fs.writeFile(path, value);
  return path;
};
const photo = join(dir, 'photo.png');
await fs.writeFile(photo, await sharp({create: {width: 8, height: 8, channels: 3, background: {r: 128, g: 128, b: 128}}}).png().toBuffer());
try {
  const context = await browser.newContext({viewport: {width: 1200, height: 1000}, permissions: ['clipboard-read', 'clipboard-write']});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const loadExpect = async (path, text) => {
    await page.locator('#recipe-status').evaluate(el => { el.textContent = ''; });
    await page.setInputFiles('#recipe-file', path);
    await page.waitForFunction(expected => document.querySelector('#recipe-status').textContent.includes(expected), text);
  };
  await page.goto(base);
  assert.equal(await page.locator('#recipe-save').isVisible(), true);
  assert.equal(await page.locator('#recipe-share').textContent(), 'Copy link');
  assert.equal(await page.locator('#recipe-save').evaluate(el => el.nextElementSibling.id), 'recipe-share');
  assert.equal(await page.locator('#recipe-share').evaluate(el => el.nextElementSibling.id), 'recipe-load');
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
  await page.fill('#gamma', '-14');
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
  assert.deepEqual(Object.keys(recipe), ['format', 'version', 'page', 'createdAt', 'settings']);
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
  assert.equal(recipe.settings.gamma, '-14');
  assert.equal(recipe.settings.invert, true);
  assert.equal(recipe.settings.overlap, '2');
  assert.equal(recipe.settings.clearance, 'side');
  assert.ok(!('photo' in recipe.settings));
  assert.ok(!('overlay' in recipe.settings));

  assert.equal(await page.locator('#recipe-share').isVisible(), true);
  await page.click('#recipe-share');
  const hash = await page.evaluate(() => location.hash);
  assert.match(hash, /^#recipe=[A-Za-z0-9_-]+$/);
  const encoded = hash.slice(8).replace(/-/g, '+').replace(/_/g, '/');
  const payload = JSON.parse(Buffer.from(encoded + '='.repeat((4 - encoded.length % 4) % 4), 'base64').toString('utf8'));
  assert.equal(payload.format, 'design-studio-recipe');
  assert.equal(payload.page, 'lithophane');
  assert.equal(payload.settings['printer-size'], '256');
  assert.equal(payload.settings.width, '120');
  assert.deepEqual(Object.keys(payload.settings).sort(), Object.keys(recipe.settings).sort());
  assert.ok(!('photo' in payload.settings));
  assert.ok(!('overlay' in payload.settings));
  await page.waitForFunction(() => /^(Link copied|Link is in the address bar)/.test(document.querySelector('#recipe-status').textContent));
  assert.match(await page.locator('#recipe-status').textContent(), /^Link copied/);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  assert.equal(copied, await page.evaluate(() => location.href));
  assert.ok(copied.length < 2000);
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {value: {writeText: () => Promise.reject(new Error('denied'))}, configurable: true}));
  await page.click('#recipe-share');
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('address bar'));
  assert.match(await page.evaluate(() => location.hash), /^#recipe=[A-Za-z0-9_-]+$/);

  const shareUrl = `${base}${hash}`;
  await page.goto('about:blank');
  await page.goto(shareUrl);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded from link'));
  assert.equal(await page.inputValue('#printer-size'), '256');
  assert.equal(await page.inputValue('#width'), '120');
  assert.equal(await page.inputValue('#height'), '100');
  assert.equal(await page.inputValue('#frame'), 'custom');
  assert.equal(await page.inputValue('#detail'), '0.1');
  assert.equal(await page.inputValue('#crop'), 'contain');
  assert.equal(await page.inputValue('#zoom'), '150');
  assert.equal(await page.inputValue('#panx'), '40');
  assert.equal(await page.inputValue('#pany'), '60');
  assert.equal(await page.inputValue('#brightness'), '12');
  assert.equal(await page.inputValue('#contrast'), '8');
  assert.equal(await page.inputValue('#gamma'), '-14');
  assert.equal(await page.locator('#invert').isChecked(), true);
  assert.equal(await page.inputValue('#overlap'), '2');
  assert.equal(await page.inputValue('#clearance'), 'side');

  await page.goto('http://localhost:4175/');
  await page.goBack();
  assert.match(await page.evaluate(() => location.hash), /^#recipe=/);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded from link'));
  assert.equal(await page.inputValue('#width'), '120');

  await page.goto(base);
  await page.evaluate(value => { location.hash = `recipe=${value}`; }, hash.slice(8));
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded from link'));
  assert.equal(await page.inputValue('#width'), '120');

  await page.goto(base);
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
  assert.equal(await page.inputValue('#gamma'), '-14');
  assert.equal(await page.locator('#invert').isChecked(), true);
  assert.equal(await page.inputValue('#overlap'), '2');
  assert.equal(await page.inputValue('#clearance'), 'side');

  await page.reload();
  const large = await write('large.json', JSON.stringify({...recipe, settings: {...recipe.settings, 'printer-size': '256', width: '200', height: '200'}}));
  await page.setInputFiles('#recipe-file', large);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded'));
  assert.equal(await page.inputValue('#printer-size'), '256');
  assert.equal(await page.inputValue('#width'), '200');
  assert.equal(await page.inputValue('#height'), '200');
  assert.equal(await page.getAttribute('#width', 'max'), '256');

  await page.reload();
  const photoRecipe = await write('photo.json', JSON.stringify({...recipe, settings: {...recipe.settings, crop: 'cover', zoom: '150', panx: '40', pany: '60'}}));
  await page.setInputFiles('#recipe-file', photoRecipe);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded'));
  await page.setInputFiles('#photo', photo);
  await page.waitForFunction(() => !document.querySelector('#stl').disabled);
  assert.equal(await page.inputValue('#zoom'), '150');
  assert.equal(await page.inputValue('#panx'), '40');
  assert.equal(await page.inputValue('#pany'), '60');
  const photoDownloadPromise = page.waitForEvent('download');
  await page.click('#recipe-save');
  const photoDownload = await photoDownloadPromise;
  const photoSaved = JSON.parse(await fs.readFile(await photoDownload.path(), 'utf8'));
  assert.deepEqual(Object.keys(photoSaved.settings).sort(), Object.keys(recipe.settings).sort());
  assert.ok(!JSON.stringify(photoSaved).includes('photo.png'));

  const wrong = await write('wrong-page.json', JSON.stringify({...recipe, page: 'desk', settings: {width: '99'}}));
  await loadExpect(wrong, 'not lithophane');
  assert.equal(await page.inputValue('#width'), '120');

  const badFrame = await write('bad-frame.json', JSON.stringify({...recipe, settings: {frame: 'nope'}}));
  await loadExpect(badFrame, 'frame');
  assert.equal(await page.inputValue('#frame'), 'custom');

  const malformed = await write('malformed.json', '{');
  await loadExpect(malformed, 'Invalid JSON');
  assert.equal(await page.inputValue('#width'), '120');

  const oversized = await write('oversized.json', 'x'.repeat(65 * 1024));
  await loadExpect(oversized, '64 KiB');
  assert.equal(await page.inputValue('#width'), '120');

  for (const [name, settings] of [
    ['strict-width.json', {width: ' 130 '}],
    ['strict-null.json', {overlap: null}],
    ['strict-bool.json', {brightness: true}],
    ['strict-hex.json', {width: '0x80'}],
  ]) {
    const path = await write(name, JSON.stringify({...recipe, settings: {...recipe.settings, ...settings}}));
    await loadExpect(path, 'must be a number');
    assert.equal(await page.inputValue('#width'), '120');
  }

  for (const [name, payload, text] of [
    ['wrong-format.json', {...recipe, format: 'other'}, 'not a Design Studio recipe'],
    ['wrong-version.json', {...recipe, version: 2}, 'Unsupported recipe version'],
    ['array.json', [], 'JSON object'],
    ['empty-settings.json', {...recipe, settings: {}}, 'no lithophane settings'],
    ['unknown-settings.json', {...recipe, settings: {nope: 'x'}}, 'no lithophane settings'],
    ['bad-checkbox.json', {...recipe, settings: {invert: 'yes'}}, 'true or false'],
    ['out-of-range.json', {...recipe, settings: {...recipe.settings, width: '999'}}, 'Use panel'],
  ]) {
    const path = await write(name, JSON.stringify(payload));
    await loadExpect(path, text);
    assert.equal(await page.inputValue('#width'), '120');
  }

  const badMax = await write('bad-max.json', JSON.stringify({...recipe, settings: {...recipe.settings, min: '3', max: '1'}}));
  await loadExpect(badMax, 'Use panel');
  assert.equal(await page.inputValue('#width'), '120');

  const badOverlap = await write('bad-overlap.json', JSON.stringify({...recipe, settings: {...recipe.settings, width: '20', overlap: '15'}}));
  await loadExpect(badOverlap, 'Edge overlap');
  assert.equal(await page.inputValue('#width'), '120');

  await page.fill('#min', '3');
  await page.fill('#max', '1');
  const noDownload = page.waitForEvent('download', {timeout: 1000}).catch(() => null);
  await page.click('#recipe-save');
  assert.equal(await noDownload, null);
  assert.match(await page.locator('#recipe-status').textContent(), /Cannot save recipe/);
  await page.fill('#min', '1');
  await page.fill('#max', '4');

  const disabledFrame = await write('disabled-frame.json', JSON.stringify({...recipe, settings: {frame: ''}}));
  await loadExpect(disabledFrame, 'frame');
  assert.equal(await page.inputValue('#frame'), 'custom');

  await page.goto('about:blank');
  await page.goto(`${base}#recipe=not-valid`);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('shared recipe'));
  assert.equal(await page.inputValue('#width'), '105');

  await page.goto('about:blank');
  await page.goto(`${base}#recipe`);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('shared recipe'));
  assert.equal(await page.inputValue('#width'), '105');

  const wrongLink = Buffer.from(JSON.stringify({...recipe, page: 'desk'})).toString('base64url');
  await page.goto('about:blank');
  await page.goto(`${base}#recipe=${wrongLink}`);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('not lithophane'));
  assert.equal(await page.inputValue('#width'), '105');

  await page.goto('about:blank');
  await page.goto(`${base}#recipe=${'A'.repeat(90000)}`);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.includes('64 KiB'));
  assert.equal(await page.inputValue('#width'), '105');

  await page.goto('about:blank');
  await page.goto(shareUrl);
  await page.waitForFunction(() => document.querySelector('#recipe-status').textContent.startsWith('Settings loaded from link'));
  await page.click('#reset');
  assert.equal(await page.evaluate(() => location.hash), '');
  assert.equal(await page.locator('#recipe-status').textContent(), '');
  await page.reload();
  assert.equal(await page.inputValue('#width'), '105');

  await page.setViewportSize({width: 390, height: 850});
  const longPage = await write('long-page.json', JSON.stringify({...recipe, page: 'x'.repeat(80), settings: {width: '120'}}));
  await loadExpect(longPage, 'not lithophane');
  assert.equal(await page.locator('#recipe-status').evaluate(el => el.scrollWidth <= el.clientWidth), true);
  assert.equal(await page.locator('#settings-recipe').evaluate(el => el.getBoundingClientRect().right <= innerWidth), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(await page.locator('#recipe-save').isVisible(), true);
  assert.equal(await page.locator('#recipe-share').isVisible(), true);
  assert.equal(await page.locator('#recipe-load').isVisible(), true);
  assert.deepEqual(errors, []);
  console.log('Lithophane recipe saved, shared by link, reloaded, kept crop across photo load, rejected invalid files and fits a 390 px viewport.');
} finally {
  await browser.close();
  await fs.rm(dir, {recursive: true, force: true});
}
