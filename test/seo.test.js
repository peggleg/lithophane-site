import test from 'node:test';
import assert from 'node:assert/strict';
import {siteOrigin,seoAssets,seoHead} from '../src/seo.js';
import {builtPages} from '../src/pages.js';
test('production SEO consistently targets the subpath',()=>{
 const a=seoAssets('https://imgdrop.app/lithophane');
 assert.equal(a.url,'https://imgdrop.app/lithophane/');assert.match(a.sitemap,/<loc>https:\/\/imgdrop.app\/lithophane\/<\/loc>/);
 assert.match(a.robots,/Sitemap: https:\/\/imgdrop.app\/lithophane\/sitemap.xml/);assert.match(a.robots,/User-agent: GPTBot\nDisallow: \/lithophane\//);assert.match(a.robots,/User-agent: \*\nAllow: \//);
 const tags=seoHead(a);assert.equal(tags.find(t=>t.attrs.rel==='canonical').attrs.href,a.url);
 assert.equal(tags.find(t=>t.attrs.property==='og:image').attrs.content,a.url+'social-card.png');assert.equal(tags.find(t=>t.attrs.rel==='icon').attrs.href,'/lithophane/favicon.svg');
 const schema=JSON.parse(a.schema);assert.equal(schema.url,a.url);assert.equal(schema.offers.price,'0');assert.equal(schema['@type'],'WebApplication');
});
test('unconfigured previews cannot advertise a fabricated canonical URL',()=>{
 const a=seoAssets('');assert.equal(a.sitemap,'');assert.match(a.robots,/Disallow: \//);assert.equal(seoHead(a).some(t=>t.attrs.rel==='canonical'),false);assert.equal(seoHead(a).find(t=>t.attrs.name==='robots').attrs.content,'noindex, nofollow');
});
test('invalid or unsafe site URLs fail configuration',()=>{
 for(const u of ['http://imgdrop.app','https://u:p@imgdrop.app','https://imgdrop.app/?x=1','https://imgdrop.app/#x','https://localhost','https://imgdrop.app/a&b','nope'])assert.throws(()=>siteOrigin(u));
});
test('every built page has its own canonical, title and schema beneath the configured mount',()=>{
 const base='https://imgdrop.app/lithophane/';
 const seen=new Set();
 for(const page of builtPages){
  const a=seoAssets(base,page.id),tags=seoHead(a),schema=JSON.parse(a.schema);
  assert.equal(a.url,base+page.path);assert.equal(schema.url,base+page.path);
  assert.equal(tags.find(t=>t.attrs.rel==='canonical').attrs.href,base+page.path);
  assert.equal(tags.find(t=>t.attrs.rel==='icon').attrs.href,'/lithophane/favicon.svg');
  assert.equal(tags.find(t=>t.attrs.property==='og:image').attrs.content,base+'social-card.png');
  seen.add(tags.find(t=>t.attrs.property==='og:title').attrs.content);
  assert.ok(a.sitemap.includes(`<loc>${base+page.path}</loc>`));
  assert.deepEqual(schema.featureList,page.features,`${page.id} feature list`);
  assert.equal(schema.browserRequirements,page.wasm?'JavaScript, WebAssembly and Web Workers required':page.workers?'JavaScript and Web Workers required':'JavaScript required');
  const preview=seoAssets('',page.id);assert.equal(preview.url,'');assert.equal(preview.sitemap,'');assert.equal(seoHead(preview).some(t=>t.attrs.rel==='canonical'),false);
 }
 assert.equal(seen.size,builtPages.length);
 for(const id of ['colouring-postcards','stained-glass','hooks']){
  const list=JSON.parse(seoAssets(base,id).schema).featureList;
  assert.ok(!list.includes('Photo to STL and 3MF'),`${id} still uses the lithophane feature list`);
 }
});
