import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const compile=p=>'data:text/javascript;base64,'+Buffer.from(ts.transpileModule(read(p),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText).toString('base64');
const s=await import(compile('src/lib/server/admin.ts'));
const env=['ADMIN_SITE_ORIGIN','CATALOGUE_API_BASE_URL'];
const clean=()=>env.forEach(k=>delete process.env[k]);
const req=(method='GET',origin='http://127.0.0.1:4324')=>new Request('http://127.0.0.1:4324/api/admin/products',{method,headers:{Cookie:'other=ignored; __session=local.signed.jwt',Origin:origin,'Idempotency-Key':'00000000-0000-0000-0000-000000000001','If-Match':'"2"','X-Role':'OWNER','X-Forwarded-Host':'untrusted.example'}});
test('private gateway rejects arbitrary paths and method confusion',()=>{
  for(const p of ['https://evil.test','../products','products/%2e%2e/admin','media/a/preview','sessions/sess_other/extra','users','products?role=OWNER'])assert.throws(()=>s.adminRoute(p,'GET'),e=>e.status===404);
  assert.throws(()=>s.adminRoute('me','POST'),e=>e.status===405);
  assert.doesNotThrow(()=>s.adminRoute('products/00000000-0000-0000-0000-000000000001/approve','POST'));
});
test('private cookie and exact configured origin fail closed',()=>{
  assert.throws(()=>s.sessionCookie(new Request('https://example.test')),e=>e.status===401);
  for(const value of ['http://0.0.0.0:4324','https://user:pass@example.test','https://example.test/path','https://example.test/','file:///private']){process.env.ADMIN_SITE_ORIGIN=value;assert.throws(()=>s.adminOrigin());}
  clean();assert.throws(()=>s.adminOrigin(),e=>e.status===503);
});
test('private gateway forwards only required credentials and safe metadata to fixed upstream',async()=>{
  process.env.ADMIN_SITE_ORIGIN='http://127.0.0.1:4324';process.env.CATALOGUE_API_BASE_URL='http://127.0.0.1:8044';
  const old=globalThis.fetch;let target,options;
  globalThis.fetch=async(url,init)=>{target=String(url);options=init;return Response.json({data:{id:'test'},meta:{request_id:'local'}});};
  try{await s.adminFetch(req('PATCH'),'products/00000000-0000-0000-0000-000000000001','PATCH',new TextEncoder().encode('{}'));
    assert.equal(target,'http://127.0.0.1:8044/api/v1/admin/products/00000000-0000-0000-0000-000000000001');assert.equal(options.headers.get('authorization'),'Bearer local.signed.jwt');
    for(const key of ['cookie','x-role','x-forwarded-host'])assert.equal(options.headers.has(key),false);
    assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');
    await assert.rejects(s.adminFetch(req('POST','https://evil.test'),'products','POST'),e=>e.status===403);
  }finally{globalThis.fetch=old;clean();}
});
test('private errors retain actionable status but remove raw provider, path and validation contents',async()=>{
  process.env.CATALOGUE_API_BASE_URL='http://127.0.0.1:8044';const old=globalThis.fetch;
  try{for(const status of [401,403,409,422,429,503]){globalThis.fetch=async()=>Response.json({error:{code:'VERSION_CONFLICT',message:'private password local path',fields:[{path:'name',message:'private raw value'}]}},{status});await assert.rejects(s.adminFetch(req(),'products'),e=>e.status===status&&!e.message.includes('password')&&e.fields[0].message==='Review this value.');}
    globalThis.fetch=async()=>Response.json({data:{private:true}});await assert.rejects(s.adminFetch(req(),'products'),e=>e.code==='INVALID_RESPONSE');
  }finally{globalThis.fetch=old;clean();}
});
test('server page gates, demo exclusion and public cache rules cover new owner routes',()=>{
  const page=read('src/pages/admin/[...path].astro'),proxy=read('src/pages/api/admin/[...path].ts');
  assert.match(page,/requireAdmin\(Astro.request\)/);assert.match(page,/isDemo/);assert.match(proxy,/if\(isDemo\)/);
  assert.equal(s.privateHeaders['Cache-Control'],'private, no-store');assert.match(s.privateHeaders['X-Robots-Tag'],/noindex/);assert.equal(s.privateHeaders.Vary,'Cookie');
  assert.match(read('public/robots.txt'),/Disallow: \/admin/);assert.match(read('public/sw.js'),/admin/);
});
test('public contract permits local validated derivatives only with explicit matching test origin',async()=>{
  const c=await import(compile('src/lib/catalogue-contract.ts'));const value={asset_id:'00000000-0000-0000-0000-000000000001',alt:'Synthetic local image',width:400,height:500,provenance:'AI_REFERENCE',label:'AI-generated design reference',urls:{400:'http://127.0.0.1:8044/api/v1/media/00000000-0000-0000-0000-000000000001/400.webp'}};
  assert.throws(()=>c.image(value));assert.doesNotThrow(()=>c.image(value,'http://127.0.0.1:8044'));assert.throws(()=>c.image(value,'http://127.0.0.1:8043'));
});
test('actual gallery render starts at the selected primary image while preserving gallery order',async()=>{
  const React=await import('react');const {renderToStaticMarkup}=await import('react-dom/server');
  const code=ts.transpileModule(read('src/components/islands/ProductGallery.tsx'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
    .replaceAll('"react/jsx-runtime"',JSON.stringify(import.meta.resolve('react/jsx-runtime')))
    .replaceAll("'react'",JSON.stringify(import.meta.resolve('react')))
    .replaceAll("'../../lib/img'",JSON.stringify(compile('src/lib/img.ts')))
    .replaceAll("'../../lib/catalogue-contract'",JSON.stringify(compile('src/lib/catalogue-contract.ts')));
  const {default:Gallery}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  const images=['secondary','primary'].map((id)=>({asset_id:id,alt:id+' view',width:800,height:1000,urls:{800:'https://res.cloudinary.com/test/image/upload/v1/published/'+id+'.webp'},provenance:'AI_REFERENCE',label:'AI-generated design reference'}));
  const html=renderToStaticMarkup(React.createElement(Gallery,{images:images.map(x=>x.urls[800]),approvedImages:images,primaryAssetId:'primary',name:'Design title'}));
  const main=html.match(/<img[^>]+>/)[0];assert.match(main,/primary.webp/);assert.match(main,/alt="primary view"/);assert.match(html,/View detail: Design title/);assert.match(html,/aria-label="Show view 2"[^>]*aria-pressed|aria-pressed="true"[^>]*aria-label="Show view 2"/);
});
test('new draft retries can reuse one explicit idempotency identity',async()=>{
  const client=await import(compile('src/lib/admin-client.ts'));const old=globalThis.fetch,keys=[];
  globalThis.fetch=async(_url,options)=>{keys.push(options.headers['Idempotency-Key']);return Response.json({data:{id:'created'},meta:{request_id:'test'}});};
  try{await client.ownerRequest('products','POST',{name:'test'},undefined,undefined,'stable-create-key');await client.ownerRequest('products','POST',{name:'test'},undefined,undefined,'stable-create-key');assert.deepEqual(keys,['stable-create-key','stable-create-key']);}finally{globalThis.fetch=old;}
});

test('a waking Render preview retries the owner check with the same credentials and a bounded deadline',async()=>{
  const original=globalThis.fetch, previous=process.env.VERCEL_ENV;
  const initialTimer=globalThis.setTimeout;
  process.env.VERCEL_ENV='preview';
  process.env.CATALOGUE_API_BASE_URL='https://example.onrender.com';
  try {
    const responses=[new Response('Starting',{status:503}),new Response('Starting',{headers:{'Content-Type':'text/html'}}),
      Response.json({data:{role:'OWNER'},meta:{request_id:'staging'}})];
    const signals=[];
    globalThis.setTimeout=(cb,ms,...args)=>initialTimer(cb,ms<5000?0:ms,...args);
    globalThis.fetch=async(target,options)=>{
      assert.equal(target.href,'https://example.onrender.com/api/v1/admin/me');
      assert.equal(options.method,'GET');
      assert.equal(options.headers.get('authorization'),'Bearer local.signed.jwt');
      assert.equal(options.redirect,'error');
      assert.equal(options.credentials,'omit');
      signals.push(options.signal);
      return responses.shift();
    };
    const result=await s.adminFetch(req(),'me');
    assert.equal(result.json.data.role,'OWNER');
    assert.equal(signals.length,3);
    assert.equal(new Set(signals).size,1);
    let calls=0;
    globalThis.fetch=async()=>{calls++;throw new TypeError('Network failure')};
    await assert.rejects(s.adminFetch(req(),'me'),e=>e.status===503);
    assert.equal(calls,3);
  } finally {
    globalThis.setTimeout=initialTimer;globalThis.fetch=original;clean();
    if(previous===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous;
  }
});

test('owner warm-up never repeats a write, access denial, rate limit or production request',async()=>{
  const original=globalThis.fetch,previous=process.env.VERCEL_ENV;
  process.env.CATALOGUE_API_BASE_URL='https://example.onrender.com';
  process.env.ADMIN_SITE_ORIGIN='http://127.0.0.1:4324';
  try {
    for(const [env,path,method,status] of [
      ['preview','products','POST',503],['preview','me','GET',401],
      ['preview','me','GET',403],['preview','me','GET',429],['production','me','GET',503],
    ]) {
      process.env.VERCEL_ENV=env;
      let calls=0;
      globalThis.fetch=async()=>{calls++;return Response.json({error:{code:'UNAVAILABLE'}},{status})};
      await assert.rejects(s.adminFetch(req(method),path,method),e=>e.status===status);
      assert.equal(calls,1);
    }
  } finally {
    globalThis.fetch=original;clean();
    if(previous===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous;
  }
});
