const normalPath=p=>{let target=path.join(root,p);if(!existsSync(target)&&p.startsWith('dist/')){const rel=p.slice(5);target=path.join(root,'dist/client',rel);if(!existsSync(target)&&rel.endsWith('.html'))target=path.join(root,'dist/client',rel.slice(0,-5),'index.html');}return target;};
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import ts from 'typescript';
import vm from 'node:vm';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>readFileSync(normalPath(p),'utf8');
const walk=d=>readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
test('four collection routes use public API data; demo rendering remains isolated',()=>{
 assert.match(read('src/pages/collections/[slug].astro'),/cataloguePage/);assert.match(read('src/pages/collections/[slug].astro'),/PublicCatalogue/);
 assert.deepEqual(JSON.parse(read('dist/products.json')),[]);
});
test('static page links resolve to static files or documented dynamic collection routes',()=>{
 for(const file of walk('dist/client').filter(p=>p.endsWith('.html')))for(const [,href] of read(file).matchAll(/href="(\/[^"#?]*)[^\"]*"/g)){
  if(href==='/'||href==='/sitemap-index.xml'||href==='/collections'||/^\/collections\/(gold|silver|devotional|coins-gifts)$/.test(href))continue;
  assert.ok(existsSync(normalPath('dist/'+href.slice(1)))||existsSync(normalPath('dist/'+href.slice(1)+'.html')),file+': '+href);
 }
});
test('editorial derivatives decode at declared widths and fit the image budget',async()=>{
 for(const slug of ['gold-editorial','silver-editorial','devotional-editorial','gifts-editorial','detail-editorial-v2']){
  for(const width of [480,900,1536]){
   const bytes=readFileSync(normalPath(`dist/editorial/${slug}-${width}.webp`));
   const metadata=await sharp(bytes).metadata();
   assert.equal(metadata.width,width);assert.equal(metadata.format,'webp');
   assert.ok(bytes.length<300000,`${slug}/${width}: ${bytes.length}`);
  }
 }
});

test('public output has responsive hero art and no mounted mobile bottom toolbar',()=>{
 const home=read('dist/index.html');
 for(const slug of ['floral-haar','payal','kadas','gold-jhumka']){
  assert.ok(home.includes('/images/'+slug+'.webp'));
  assert.equal(readFileSync(normalPath('dist/client/images/'+slug+'.webp')).subarray(8,12).toString(),'WEBP');
 }
 assert.match(read('src/styles/storefront-responsive.css'),/\.frame-0/);

 for(const file of walk('dist/client').filter(p=>p.endsWith('.html'))){
  assert.doesNotMatch(read(file),/class="bottom-nav|aria-label="Primary"/);
 }
});

test('reduced motion skips reveals and a changed preference cancels a running reveal',()=>{
 const compiled=ts.transpileModule(read('src/scripts/reveal.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
 for(const initiallyReduced of [true,false]){
  let listener,callback,created=0,observed=0,cancelled=0;
  const preference={matches:initiallyReduced,addEventListener:(_,fn)=>{listener=fn;}};
  class Observer{constructor(fn){created++;callback=fn;}observe(){observed++;}unobserve(){}}
  const target={animate(){return {cancel(){cancelled++;},finished:new Promise(()=>{})};}};
  const doc={addEventListener(){},querySelectorAll(selector){return selector==='[data-reveal]'?[target]:[];}};
  vm.runInNewContext(compiled,{window:{matchMedia:()=>preference,IntersectionObserver:Observer},IntersectionObserver:Observer,document:doc,HTMLImageElement:class {}});
  assert.equal(created,initiallyReduced?0:1);assert.equal(observed,initiallyReduced?0:1);
  if(!initiallyReduced){callback([{isIntersecting:true,target}]);listener({matches:true});assert.equal(cancelled,1);}
 }
});

const campaignModule=async()=>import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(read('src/scripts/campaign.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64')}`);
test('campaign clock uses three seconds, composes pause reasons and wraps manual navigation',async()=>{
 const {createCampaignRotation}=await campaignModule();let pending,delay,changes=[];
 const rotation=createCampaignRotation({count:4,show:async()=>true,changed:(i,m)=>changes.push([i,m]),setTimer:(fn,ms)=>{pending=fn;delay=ms;return 1;},clearTimer:()=>pending=undefined});
 rotation.start();assert.equal(delay,3000);rotation.pause('hidden',true);assert.equal(pending,undefined);
 rotation.pause('reduced',true);rotation.pause('hidden',false);assert.equal(pending,undefined);
 await rotation.previous();assert.equal(rotation.current(),3);assert.equal(pending,undefined);
 rotation.pause('reduced',false);assert.equal(delay,3000);pending();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(changes.at(-1),[0,false]);
});
test('campaign leaves current slide on failed image and rejects stale async completions',async()=>{
 const {createCampaignRotation}=await campaignModule();let resolveFirst;let pending;const changes=[];
 const rotation=createCampaignRotation({count:4,show:i=>i===1?new Promise(resolve=>resolveFirst=resolve):Promise.resolve(i!==3),changed:i=>changes.push(i),setTimer:fn=>{pending=fn;return 1;},clearTimer:()=>pending=undefined});
 const first=rotation.go(1);await rotation.go(2);resolveFirst(true);await first;assert.equal(rotation.current(),2);assert.deepEqual(changes,[2]);
 await rotation.go(3);assert.equal(rotation.current(),2);assert.equal(rotation.paused(),true);assert.equal(pending,undefined);
});
test('campaign initial HTML is useful without JS and defers three other hero downloads',()=>{
 const home=read('dist/index.html');const hero=home.match(/<section[^>]*class="hero"[\s\S]*?<\/section>/)?.[0]??'';
 assert.match(hero,/Jewellery for/);assert.equal((hero.match(/data-src=/g)||[]).length,3);
 assert.equal((hero.match(/fetchpriority="high"/g)||[]).length,1);
 assert.equal((hero.match(/<a /g)||[]).length,1);
 assert.doesNotMatch(hero,/<button|aria-live="assertive"/);
 for(const [label,query] of [['designs',''],['payal','?filter=Payal'],['bangles','?filter=Bangles'],['earrings','?filter=Earrings']]){
  assert.ok(hero.includes('data-label="Explore '+label+'" data-url="/designs'+query+'"'));
 }
 assert.doesNotMatch(hero,/Explore Collections|Enquire on WhatsApp|hero-location|figcaption/);
 assert.doesNotMatch(home,/class="announcement"/);
 assert.match(read('src/components/islands/CatalogueBrowser.tsx'),/catalogue-controls/);
});
