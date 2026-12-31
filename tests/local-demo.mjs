const normalPath=p=>{let target=path.join(root,p);if(!existsSync(target)&&p.startsWith('dist/')){const rel=p.slice(5);target=path.join(root,'dist/client',rel);if(!existsSync(target)&&rel.endsWith('.html'))target=path.join(root,'dist/client',rel.slice(0,-5),'index.html');}return target;};
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import path from 'node:path';import sharp from 'sharp';
import {validateDemo} from '../scripts/demo-guard.mjs';
const root=path.resolve(import.meta.dirname,'..'),read=p=>readFileSync(normalPath(p),'utf8'),json=p=>JSON.parse(read(p));
const data=json('demo/catalogue.json'),walk=d=>readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
test('exactly 24 distinct references with six per collection and unsupported fields rejected',()=>{
 assert.equal(validateDemo(data).length,24);const clone=structuredClone(data);clone[1].code=clone[0].code;assert.throws(()=>validateDemo(clone));
 const fake=structuredClone(data);fake[0].price=100;assert.throws(()=>validateDemo(fake));
});
test('24 unique original sources match the recorded independent generation hashes',()=>{
 const sources=json('demo/IMAGE-PROVENANCE.json').records;assert.equal(sources.length,24);
 assert.equal(new Set(sources.map(p=>p.source)).size,24);assert.equal(new Set(sources.map(p=>p.sha256)).size,24);
 for(const p of sources)assert.equal(createHash('sha256').update(readFileSync(path.join(root,p.localOriginal))).digest('hex'),p.sha256);
});
test('demo output has exactly 24 detail pages, noindex on every page and six cards per collection',()=>{
 assert.deepEqual(json('dist-demo/products.json'),data);
 const pages=walk('dist-demo').filter(p=>p.endsWith('.html')&&!p.endsWith('offline.html'));assert.equal(pages.length,36+5+json('src/config/designs.json').length);
 for(const file of pages){const html=read(file);assert.match(html,/<meta name="robots" content="noindex, nofollow"/);assert.doesNotMatch(html,/<link rel="canonical"/);assert.match(html,/Illustrative design references\. Please contact us to confirm availability and final specifications\./);}
 for(const slug of ['gold','silver','devotional','coins-gifts'])assert.equal((read(`dist-demo/collections/${slug}.html`).match(/class="product-card"/g)||[]).length,6);
 assert.equal(walk('dist-demo/product').filter(p=>p.endsWith('.html')).length,24);assert.match(read('dist-demo/robots.txt'),/Disallow: \//);assert.ok(!existsSync(path.join(root,'dist-demo/sitemap-index.xml')));
});
test('each demo detail has the correct unique enquiry code, no public-domain demo URL and working local links',()=>{
 for(const p of data){const html=read(`dist-demo/product/${p.id}.html`);assert.match(html,new RegExp(p.code));assert.match(html,/Review design enquiry/);assert.match(read('src/components/islands/ProductEnquiry.tsx'),/Continue in WhatsApp/);assert.doesNotMatch(html,/https:\/\/diamondjewellers.shop\/product\/demo-|localhost|127\.0\.0\.1/);
 for(const [,href] of html.matchAll(/href="(\/[^"#?]*)[^\"]*"/g)){if(href==='/')continue;assert.ok(existsSync(path.join(root,'dist-demo',href.slice(1)))||existsSync(path.join(root,'dist-demo',href.slice(1)+'.html')),`${p.code}: ${href}`);}}
 for(const p of walk('dist-demo/product'))assert.match(path.basename(p),/^demo-(?:gld|slv|dev|gft)-\d{3}\.html$/);
});
test('all 72 optimized catalogue derivatives decode at 4:5 and fit listing/zoom budgets',async()=>{
 for(const p of data)for(const width of [400,800,1000]){const bytes=readFileSync(path.join(root,`dist-demo/assets/opt/${p.image}-${width}.webp`)),meta=await sharp(bytes).metadata();assert.equal(meta.width,width);assert.equal(meta.height,width*1.25);assert.equal(meta.format,'webp');assert.ok(bytes.length<(width===400?65000:250000),`${p.code}/${width}: ${bytes.length}`);}
});
