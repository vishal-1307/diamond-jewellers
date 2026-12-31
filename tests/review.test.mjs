import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const config = JSON.parse(read('vercel.json'));
const headers = Object.fromEntries(config.headers.find(h=>h.source==='/(.*)').headers.map(h=>[h.key,h.value]));

test('Git deployments serve only the static review directory',()=>{
  assert.equal(config.buildCommand,'npm run build:review');
  assert.equal(config.outputDirectory,'dist-review');
  assert.equal(config.framework,null);
  assert.match(headers['X-Robots-Tag'],/noindex/);
  assert.match(headers['Content-Security-Policy'],/form-action 'none'/);
  assert.match(read('astro.review.config.mjs'),/adapter: undefined/);
});

test('old shortlist and gallery bookmarks resolve on the static host',()=>{
  assert.deepEqual(config.redirects.find(r=>r.source==='/cart'),{source:'/cart',destination:'/saved',permanent:true});
  for(const key of ['q','filter'])assert.ok(config.redirects.some(r=>r.source==='/collections' && r.destination==='/designs' && r.has.some(c=>c.type==='query'&&c.key===key)));
});

test('the full catalogue deployment keeps separate owner and crawler policies',()=>{
  const live=JSON.parse(read('vercel.catalogue.json'));
  const policy=live.headers.find(h=>h.source==='/(.*)').headers;
  assert.ok(!policy.some(h=>h.key==='X-Robots-Tag'));
  assert.match(policy.find(h=>h.key==='Content-Security-Policy').value,/clerk/);
  assert.ok(!live.buildCommand?.includes('build:review'));
});
