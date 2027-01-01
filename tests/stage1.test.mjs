const normalPath=p=>{let target=join(root,p);if(!existsSync(target)&&p.startsWith('dist/')){const rel=p.slice(5);target=join(root,'dist/client',rel);if(!existsSync(target)&&rel.endsWith('.html'))target=join(root,'dist/client',rel.slice(0,-5),'index.html');}return target;};
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import ts from 'typescript';

const root = resolve(import.meta.dirname, '..');
const read = (path) => readFileSync(normalPath(path), 'utf8');
const json = (path) => JSON.parse(read(path));
const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
const builtFiles = walk('dist/client');
const builtText = builtFiles.filter((p) => /\.(html|js|json|xml|svg|webmanifest)$/.test(p)).map(read).join('\n');
const loadTs = async (path) => {
  const output = ts.transpileModule(read(path), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(output).toString('base64')}`);
};

test('no unapproved listings or retired product pages are published', () => {
  assert.deepEqual(json('public/products.json'), []);
  assert.deepEqual(json('dist/products.json'), []);
  assert.ok(!existsSync(join(root, 'dist/client/product')));
  assert.doesNotMatch(builtText, /(?:href|src)="\/product\/[a-z]\d+\b/i);
  assert.equal(builtFiles.filter(p=>/[/\\]designs[/\\].*[/\\]index\.html$/.test(p)).length,json('src/config/designs.json').length);
});

test('legacy assets, rate workflow and retired widgets stay out of the build', () => {
  assert.ok(!builtFiles.some(p=>/[/\\]assets[/\\].*\.png$/i.test(p)));
  assert.ok(!existsSync(join(root,'dist/client/rates.json')));
  assert.doesNotMatch(builtText, /PUBLIC_CHAT_API_URL|PUBLIC_RATES_API_URL|chat-launcher|ChatWidget|gold24k|gold22k|\/chat\b|\/rates\b|BIS hallmarked|HUID|certified diamonds|aggregateRating|2005|category=Bridal|category=Diamond|category=Platinum|stage1-fixture|stage1-gallery-check/i);
  assert.ok(!existsSync(join(root, '.github/workflows/update-rates.yml')));
});

test('verified business configuration, canonical host and cart redirect are preserved', () => {
  assert.ok(read('dist/contact.html').includes('rel="canonical" href="https://diamondjewellers.shop/contact"'));
  const contact = read('dist/contact.html');
  for (const text of ['+91 99314 54704', '+91 85443 28394', 'diamondjewellers1995@gmail.com', 'In front of Hospital Road, Vidyapati Chowk', '847452']) assert.ok(contact.includes(text), text);
  assert.ok(contact.includes('tel:+919931454704'));
  assert.ok(contact.includes('tel:+918544328394'));
  assert.ok(contact.includes('https://wa.me/918544328394?text='));
  assert.ok(contact.includes('destination=26.442886776834193,85.89947041143203'));
  assert.deepEqual(json('vercel.catalogue.json').redirects, [{ source: '/cart', destination: '/saved', permanent: true }]);
});

test('legitimate routes, truthful empty state and approved collections remain', () => {
  for(const p of ['index','about','contact','custom','faq','saved','404'])assert.ok(existsSync(normalPath(`dist/${p}.html`)),p);
  assert.ok(existsSync(join(root,'.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs')));
  const home = read('dist/index.html');
  assert.match(home, /Since 1995/);
  for (const label of ['Gold', 'Silver', 'Devotional', 'Coins &amp; Gifts']) assert.ok(home.includes(label), label);
  assert.match(home, /AI illustrations for inspiration/);
  assert.match(home, /href="\/designs"/);
  const headers=json('vercel.json').headers.find(r=>r.source==='/(.*)').headers;
  for(const key of ['X-Content-Type-Options','Permissions-Policy','Content-Security-Policy','Referrer-Policy','X-Frame-Options'])assert.ok(headers.some(h=>h.key===key&&h.value));
  assert.match(read('src/components/islands/CatalogueBrowser.tsx'), /The catalogue is being prepared/);
  assert.match(read('src/lib/catalogue-contract.ts'), /Our catalogue showcases design references/);
  assert.doesNotMatch(read('dist/sitemap-0.xml'), /\/product\/|\/saved|\/404/);
});

test('rendered structured data contains no unsupported product, price, payment or review assertions', () => {
  for (const path of builtFiles.filter((p) => p.endsWith('.html'))) {
    for (const match of read(path).matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
      const value = JSON.parse(match[1]);
      const text = JSON.stringify(value);
      assert.doesNotMatch(text, /"@type":"(?:Product|Offer|Review|AggregateRating)"|priceRange|paymentAccepted/);
    }
  }
});

test('JSON-LD serialization cannot end its script container and preserves the data', async () => {
  const { serializeJsonLd } = await loadTs('src/lib/serialize.ts');
  const value = { text: '</script><img src=x onerror=alert(1)>', quote: '" and &' };
  const encoded = serializeJsonLd(value);
  assert.ok(!encoded.includes('<'));
  assert.deepEqual(JSON.parse(encoded), value);
});

test('saved-list parsing handles corrupt, wrong-shape and duplicate data without rewriting storage', async () => {
  const { getSaved } = await loadTs('src/lib/saved.ts');
  let value = '{broken'; let writes = 0;
  globalThis.localStorage = { getItem: () => value, setItem: () => writes++ };
  assert.deepEqual(getSaved(), []);
  value = '{"id":"g001"}'; assert.deepEqual(getSaved(), []);
  value = JSON.stringify([null, { id: 'g001', name: 'old', image: 'old' }, { id: 'g001', name: 'duplicate', image: 'old' }, { id: '../escape', name: 'bad', image: 'bad' }]);
  assert.deepEqual(getSaved(), [{ id: 'g001', name: 'old', image: 'old' }]);
  assert.equal(writes, 0);
  delete globalThis.localStorage;
});

test('saved-list writes report denied storage rather than fake success', async () => {
  const { toggleSaved, savedStorageAvailable } = await loadTs('src/lib/saved.ts');
  globalThis.localStorage = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  assert.equal(savedStorageAvailable(), false);
  assert.equal(toggleSaved({ id: 'g001', name: 'old', image: 'old' }), false);
  delete globalThis.localStorage;
});

function worker(overrides = {}) {
  const handlers = {};
  const sandbox = { self: { addEventListener: (name, fn) => handlers[name] = fn, clients: { claim: async () => {} }, skipWaiting: async () => {} }, URL, Response, location: { origin: 'https://local.example' }, ...overrides };
  runInContext(read('public/sw.js'), createContext(sandbox));
  return handlers;
}

test('service worker bypasses private, API, JSON, auth-bearing and withdrawn product requests', () => {
  const events = worker();
  const cases = ['/api/v1/products', '/admin', '/auth/callback', '/products.json', '/product/g001','/collections','/collections/silver','/sitemap-products.xml'];
  for (const path of cases) {
    let used = false;
    events.fetch({ request: { url: `https://local.example${path}`, method: 'GET', headers: new Headers(), mode: 'cors' }, respondWith: () => used = true });
    assert.equal(used, false, path);
  }
  let used = false;
  events.fetch({ request: { url: 'https://local.example/private.png', method: 'GET', headers: new Headers({ Authorization: 'Bearer dummy' }) }, respondWith: () => used = true });
  assert.equal(used, false);
});

test('service worker rollover deletes only its obsolete caches', async () => {
  const removed = []; let wait = Promise.resolve();
  const events = worker({ caches: { keys: async () => ['dj-v2', 'dj-stage1-v1', 'dj-visual-v1', 'dj-brand-v3', 'unrelated-cache'], delete: async (key) => removed.push(key) } });
  events.activate({ waitUntil: (p) => wait = p }); await wait;
  assert.deepEqual(removed, ['dj-v2', 'dj-stage1-v1', 'dj-visual-v1', 'dj-brand-v3']);
});

test('offline navigation retains a genuine fallback without inventing catalogue data', async () => {
  const cached = new Set();
  const events = worker({
    fetch: async () => { throw new Error('offline'); },
    caches: {
      open: async () => ({ addAll: async paths => paths.forEach(path => cached.add(path)) }),
      match: async request => request === '/offline' && cached.has(request) ? new Response('Offline: contact the shop') : undefined,
    },
  });
  let installed=Promise.resolve();
  events.install({ waitUntil: promise => installed = promise });
  await installed;
  assert.ok(cached.has('/offline'));
  assert.ok(!cached.has('/offline.html'));
  let response = Promise.resolve(new Response());
  events.fetch({ request: { url: 'https://local.example/contact', method: 'GET', headers: new Headers(), mode: 'navigate' }, respondWith: (p) => response = p });
  assert.equal(await (await response).text(), 'Offline: contact the shop');
});

test('saved-list survives browsers that deny the storage getter itself', async () => {
  const saved = await loadTs('src/lib/saved.ts');
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage disabled'); } });
  try {
    assert.deepEqual(saved.getSaved(), []);
    assert.equal(saved.savedStorageAvailable(), false);
    assert.equal(saved.toggleSaved({id:'legacy', name:'', image:''}), false);
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});

test('saved-list rapid clicks and cross-tab saves do not toggle a verified design back off', async () => {
  const {runInNewContext}=await import('node:vm');
  const script=ts.transpileModule(read('src/scripts/saved-ui.ts'),{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS
  }}).outputText;
  let click,finish,saved=false,requests=0,writes=0;
  const btn={dataset:{id:'verified'},setAttribute(){},removeAttribute(){}};
  const event={target:{closest:()=>btn},preventDefault(){}};
  const helpers={getSaved:()=>[],isSaved:()=>saved,toggleSaved:()=>{writes++;saved=!saved;return true;}};
  const publicGet=()=>new Promise(resolve=>{requests++;finish=resolve});
  runInNewContext(script,{
    exports:{},require:name=>name.endsWith('/saved')?helpers:{isDemo:false,publicGet,findIdea:()=>undefined},
    document:{body:{addEventListener:(_,fn)=>{click=fn}},getElementById:()=>null,querySelectorAll:()=>[]},
    window:{addEventListener(){}}
  });
  const first=click(event);
  await click(event);
  assert.equal(requests,1);
  finish({data:{public_id:'verified'}});
  await first;
  assert.equal(writes,1);
  assert.equal(saved,true);
  saved=false;
  const later=click(event);
  saved=true; // The save was completed in another tab.
  finish({data:{public_id:'verified'}});
  await later;
  assert.equal(writes,1);
  saved=false;
  const mismatch=click(event);
  finish({data:{public_id:'different'}});
  await mismatch;
  assert.equal(writes,1);
});
