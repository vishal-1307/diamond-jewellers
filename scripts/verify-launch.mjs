// Read-only release check. Never sends credentials, submits forms or follows a redirect off site.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';

const {values} = parseArgs({options:{
  origin:{type:'string',default:'http://127.0.0.1:4322'},
  'fixture':{type:'boolean'}, 'catalogue':{type:'boolean'}, 'owner':{type:'boolean'}, 'production':{type:'boolean'}
}});
const target = new URL(values.origin);
const local = target.protocol==='http:' && target.hostname==='127.0.0.1';
const site = 'https://diamondjewellers.shop';
assert.ok((local||target.protocol==='https:') && target.href===target.origin+'/' && !target.username && !target.password,
  'Use a bare HTTPS origin or a loopback preview URL without login details.');
if (values.production) assert.equal(target.origin,site,'Production checks require the real domain.');
if(values.fixture) assert.ok(local,'Fixtures must use the local loopback address.');
const catalogue = values.catalogue || values.owner || values.fixture;
const expected = JSON.parse(readFileSync(new URL('../src/config/designs.json', import.meta.url),'utf8'));
const seenTitles = new Set();
const assets = new Set();
const pages = new Set();
const canonicalHost = new URL(site);
const failures = [];

async function fetchLocal(path, status=200, method='GET') {
  const url = new URL(path,target);
  assert.equal(url.origin,target.origin,'Refusing external request');
  const response = await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(15000),method});
  assert.equal(response.status,status,path+' returned HTTP '+response.status);
  if(values.production && status===200 && !path.startsWith('/admin') && !path.startsWith('/api/') && path!=='/sitemap-products.xml'){
    assert.doesNotMatch(response.headers.get('x-robots-tag')||'',/noindex/i,path+' has a noindex response header');
  }
  return response;
}

async function check(name,fn) {
  try {await fn();}
  catch(error) {failures.push(name+' — '+error.message.split('\n')[0].slice(0,180));}
}

function locations(xml) {
  const matches=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
  for(const u of matches) {
    assert.equal(u.origin,canonicalHost.origin,'Unexpected sitemap host');
    assert.equal(u.search+u.hash,'','Sitemap contains query or hash');
    assert.doesNotMatch(u.pathname,/^\/(?:admin|api|saved|showroom|404)(?:\/|$)/);
  }
  return matches.map(u=>u.pathname);
}

await check('Robots rules',async()=>{
  const robots=await (await fetchLocal('/robots.txt')).text();
  assert.ok(robots.includes('Sitemap: '+site+'/sitemap-index.xml'));
  assert.ok(robots.includes('Disallow: /admin'));
  assert.doesNotMatch(robots,/^Disallow:\s*\/\s*$/m);
});
await check('Shop details',async()=>{
  const guide=await (await fetchLocal('/llms.txt')).text();
  for(const item of ['Vidyapati Chowk','+91 99314 54704','+91 85443 28394','AI illustrations'])assert.ok(guide.includes(item),item);
});
await check('Sitemap index',async()=>{
  const maps=locations(await (await fetchLocal('/sitemap-index.xml')).text());
  assert.ok(maps.includes('/sitemap-0.xml'));
  if(catalogue)assert.ok(maps.includes('/sitemap-products.xml'),'Build with CATALOGUE_API_BASE_URL set');
  for(const map of maps){
    const body=await (await fetchLocal(map)).text();
    assert.ok(body.includes('<urlset'));
    for(const path of locations(body)) {
      assert.ok(!pages.has(path),'Duplicate entry '+path);
      pages.add(path);
    }
  }
  for(const path of ['/','/about','/custom','/contact','/collections','/designs','/faq','/catalogue-disclaimer',
    ...['gold','silver','devotional','coins-gifts'].map(s=>'/collections/'+s),
    ...expected.map(d=>'/designs/'+d.slug)]) assert.ok(pages.has(path),'Missing route '+path);
});
for (const path of pages) await check(path,async()=>{
  const html=await (await fetchLocal(path)).text();
  const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title&&!seenTitles.has(title),'Missing or duplicate title');
  seenTitles.add(title);
  assert.match(html,/<meta name="description" content="[^"]+"/);
  const headings = [...html.matchAll(/<h1\b[^>]*>/g)].filter(([tag])=>!tag.includes(' hidden'));
  assert.equal(headings.length,1,'Expected one visible main heading');
  const canonical = new URL(path,site).href;
  assert.ok(html.includes('property="og:url" content="'+canonical+'"'),'Incorrect social URL');
  const noindex = /<meta name="robots" content="[^"]*noindex/i;
  if(values.fixture){
    assert.match(html,noindex,'Fixtures must opt out of indexing');
    assert.ok(!html.includes('rel="canonical"'),'Test fixtures should omit canonical links');
  } else {
    assert.ok(html.includes('rel="canonical" href="'+canonical+'"'),'Incorrect canonical');
    assert.doesNotMatch(html,noindex,'Unexpected noindex');
  }
  for(const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(m[1]);
  assert.ok(html.includes('"JewelryStore"'),'Missing shop structured data');
  for(const [,href] of html.matchAll(/<a\b[^>]*?href="(\/[^"]*)"/g)){
    const route = new URL(href,site);
    assert.equal(route.origin,site,'Unexpected link host');
    assert.ok(pages.has(route.pathname)||['/saved','/showroom'].includes(route.pathname),'Unknown destination '+route.pathname);
  }
  for (const m of html.matchAll(/\s(?:src|poster|href)="(\/[^"?#]+)"/g)) {
    if (/\.(?:webp|jpg|png|svg|woff2|css|js)$/.test(m[1])) assets.add(m[1]);
  }
  for(const m of html.matchAll(/\ssrcset="([^"]+)"/g))for(const item of m[1].split(',')){
    const asset=item.trim().split(/\s+/)[0];
    if(asset.startsWith('/'))assets.add(asset);
  }
  const og=html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert.ok(og,'Missing share image');
  if(new URL(og).origin===site)assets.add(new URL(og).pathname);
});
for (const path of assets) await check(path,async()=>{
  const r=await fetchLocal(path,200,'HEAD');
  assert.doesNotMatch(r.headers.get('content-type')||'',/text\/html/i,'Asset returned HTML');
});
if(catalogue) await check('Published catalogue',async()=>{
  const res=await fetchLocal('/api/catalogue/products?limit=1');
  const reply=await res.json();
  assert.ok(Array.isArray(reply.data)&&Number.isInteger(reply.meta.total));
  console.log('Published shop designs',reply.meta.total);
  assert.equal([...pages].filter(p=>p.startsWith('/product/')).length,reply.meta.total,'Product sitemap count differs from API');
});
await check('Signed-out admin isolation',async()=>{
  const me=await fetchLocal('/api/admin/me',401);
  assert.match(me.headers.get('cache-control')??'',/no-store/);
  const dashboard=await fetchLocal('/admin/dashboard',303);
  assert.match(dashboard.headers.get('location')||'',/^\/admin\/login/);
  assert.match(dashboard.headers.get('x-robots-tag')||'',/noindex/);
  if(values.owner){
    const login=await fetchLocal('/admin/login');
    assert.match(login.headers.get('cache-control')??'',/no-store/);
    assert.doesNotMatch(await login.text(),/Sign-in needs secure setup|Owner access is temporarily unavailable/);
  }
});
console.log('Checked',pages.size,'sitemap pages and',assets.size,'local assets.');
if(failures.length) {
  console.error(failures.slice(0,15).join('\n'));
  console.error(failures.length,'checks failed.');
  process.exitCode=1;
} else console.log('Read-only checks passed. A real invited owner must still verify sign-in.');
