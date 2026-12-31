const normalPath=p=>{let target=path.join(root,p);if(!existsSync(target)&&p.startsWith('dist/')){const rel=p.slice(5);target=path.join(root,'dist/client',rel);if(!existsSync(target)&&rel.endsWith('.html'))target=path.join(root,'dist/client',rel.slice(0,-5),'index.html');}return target;};
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';import path from 'node:path';import ts from 'typescript';
import {demoEnabled} from '../scripts/demo-guard.mjs';
import postcss from 'postcss';
const root=path.resolve(import.meta.dirname,'..'),read=p=>readFileSync(normalPath(p),'utf8'),json=p=>JSON.parse(read(p));
const walk=d=>readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
test('all selected self-hosted font faces survive the production CSS pipeline',()=>{
 const css=walk('dist/client').filter(p=>p.endsWith('.css')).map(read).join('\n')+'\n'+[...read('dist/index.html').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');
 const families=[];postcss.parse(css).walkAtRules('font-face',r=>{r.walkDecls('font-family',d=>families.push(d.value.replace(/["']/g,'')));});
 for(const family of ['DM','Baskervville','Cinzel'])assert.ok(families.includes(family),family);
 for(const font of ['dm','serif','italic','mark'])assert.ok(css.includes('/fonts/'+font+'.woff2'),font);
});
test('demo requires an explicit local helper and rejects hosted/CI environments',()=>{
 assert.equal(demoEnabled({}),false);assert.throws(()=>demoEnabled({DJ_LOCAL_DEMO:'1'}));
 assert.equal(demoEnabled({DJ_LOCAL_DEMO:'1',DJ_DEMO_BUILD_HELPER:'1'}),true);
 for(const key of ['CI','VERCEL','RENDER'])assert.throws(()=>demoEnabled({DJ_LOCAL_DEMO:'1',DJ_DEMO_BUILD_HELPER:'1',[key]:'1'}));
});
test('normal output contains zero demo data, pages, images or demo route references',()=>{
 assert.deepEqual(json('dist/products.json'),[]);assert.deepEqual(json('public/products.json'),[]);
 for(const file of walk('dist/client')){assert.doesNotMatch(file,/demo-(gld|slv|dev|gft)/);if(/\.(html|js|json|xml)$/.test(file))assert.doesNotMatch(read(file),/DEMO-(?:GLD|SLV|DEV|GFT)-\d{3}|\/product\/demo-/);}
 assert.match(read('astro.config.mjs'),/site: 'https:\/\/diamondjewellers.shop'/);assert.match(read('astro.config.mjs'),/trailingSlash: 'never'/);
});
test('enquiry validation preserves Unicode, encodes delimiters and requires explicit review',async()=>{
 const compiled=ts.transpileModule(read('src/lib/enquiry.ts'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;const {prepareEnquiry}=await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
 assert.ok(prepareEnquiry({name:'',phone:'',jewelleryType:'',message:'  '}).error);
 const result=prepareEnquiry({name:'मैथिली & A',phone:'+91 1234567890',jewelleryType:'Other / not sure',message:'A lotus & a leaf? #idea'});const url=new URL(result.href);assert.equal(url.pathname,'/918544328394');assert.equal(url.searchParams.get('text'),result.text);assert.ok(result.text.includes('मैथिली & A'));assert.ok(result.text.includes('A lotus & a leaf? #idea'));
 assert.doesNotMatch(read('src/components/islands/EnquiryForm.tsx'),/window\.open|fetch\(/);assert.match(read('src/components/islands/EnquiryForm.tsx'),/Review enquiry/);
});
