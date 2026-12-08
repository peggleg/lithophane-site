import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readdirSync} from 'node:fs';
import {builtPages, homePages, navLinks, pageByHtml, pageByPath, pageFeatures, pageInfo, pages, retiredPages} from '../src/pages.js';

const ignored = new Set(['.git', 'artifacts', 'dist', 'dist-preview', 'node_modules']);

test('every page HTML is in the registry', () => {
  const htmls = readdirSync('.', {withFileTypes: true})
    .filter(entry => entry.isDirectory() && !ignored.has(entry.name) && existsSync(`${entry.name}/index.html`))
    .map(entry => `${entry.name}/index.html`)
    .concat('index.html');
  for (const html of htmls) assert.ok(pages.some(page => page.html === html), `Unregistered page HTML: ${html}`);
  for (const page of pages) assert.ok(existsSync(page.html), `Missing page HTML: ${page.html}`);
  assert.equal(new Set(pages.map(page => page.id)).size, pages.length);
  assert.equal(new Set(pages.map(page => page.path)).size, pages.length);
});

test('built pages have complete metadata', () => {
  for (const page of builtPages) {
    assert.ok(page.title, page.id);
    assert.ok(page.description, page.id);
    assert.ok(Array.isArray(page.features) && page.features.length, page.id);
    assert.equal(typeof page.wasm, 'boolean', page.id);
    assert.equal(typeof page.workers, 'boolean', page.id);
  }
  assert.equal(Object.keys(pageInfo).length, builtPages.length);
  assert.equal(Object.keys(pageFeatures).length, builtPages.length);
  for (const page of retiredPages) {
    assert.equal(page.built, false, page.id);
    assert.equal(pageInfo[page.id], undefined, page.id);
  }
});

test('navigation and homepage lists point at built pages', () => {
  for (const entry of homePages) assert.ok(builtPages.includes(entry), entry.id);
  for (const link of navLinks) assert.ok(builtPages.some(page => page.id === link.page), link.page);
  assert.equal(new Set(navLinks.map(link => link.page)).size, navLinks.length);
  assert.equal(homePages.length, 18);
  assert.equal(navLinks.length, 18);
  for (const page of builtPages) {
    if (page.homeCard) assert.ok(page.homeGroup, page.id);
    if (page.nav) assert.ok(['personalise', 'home-living', 'workspace', 'hobbies-games'].includes(page.nav.group), page.id);
  }
  assert.equal(pageByHtml.get('/index.html'), 'home');
  assert.equal(pageByPath.get('/'), 'home');
  assert.equal(pageByHtml.get('/desk/index.html'), 'desk');
  assert.equal(pageByPath.get('/desk/'), 'desk');
});
