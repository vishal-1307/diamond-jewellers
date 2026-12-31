import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const compiled=ts.transpileModule(read('src/lib/catalogue-contract.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const moduleUrl='data:text/javascript;base64,'+Buffer.from(compiled).toString('base64');const c=await import(moduleUrl);
const image={asset_id:'id',alt:'Reference',width:800,height:1000,urls:{'400':'https://res.cloudinary.com/test/image/upload/v1/published/ref-small.webp','800':'https://res.cloudinary.com/test/image/upload/v1/published/ref.webp'},provenance:'AI_REFERENCE',label:'AI-generated design reference'};
const card={public_id:'public-123',product_url:'/product/public-123',name:'<img onerror=alert(1)>',design_code:'GLD-TEST-001',primary_image:image,collection:{slug:'gold',name:'Gold'},category:{slug:'gold-necklaces',name:'Necklaces'},availability:'ENQUIRE',is_new:false,is_featured:false};
const envelope={data:[card],meta:{request_id:'test',total:1,limit:16,next_cursor:null,facets:{collection:{gold:1}}}};
test('contract explicitly projects public fields and keeps renderable text as text',()=>{const data=c.parseEnvelope('products',{...envelope,data:[{...card,internal_notes:'private',draft_name:'secret'}]});assert.equal(data.data[0].name,card.name);assert.ok(!('internal_notes'in data.data[0]));assert.equal(data.data[0].availability,'ENQUIRE');});
test('images only use actual approved variants and reject untrusted origins/protocols',()=>{assert.equal(c.variants(image).thumb,image.urls['400']);assert.equal(c.variants(image).zoom,image.urls['800']);for(const url of ['javascript:alert(1)','https://evil.test/a.webp','http://res.cloudinary.com/test/image/upload/v1/a.webp','https://res.cloudinary.com/test/image/upload/v1/private/a.webp?token=x'])assert.throws(()=>c.image({...image,urls:{800:url}}));assert.throws(()=>c.image({...image,width:0}));});
test('listing cannot silently turn a malformed success into an empty catalogue',()=>{for(const key of ['total','limit','next_cursor','facets']){const copy=structuredClone(envelope);delete copy.meta[key];assert.throws(()=>c.parseEnvelope('products',copy));}assert.throws(()=>c.parseEnvelope('products',{data:null,meta:envelope.meta}));assert.throws(()=>c.parseEnvelope('products',{...envelope,data:Array(17).fill(card)}));});
test('query limits, duplicate singulars, unknown fields and hostile facets fail closed',()=>{for(const q of ['limit=17','sort=price','q=a&q=b','category=../private','cursor='+('x'.repeat(2049)),'admin=true','featured=yes','q='+('x'.repeat(101))])assert.throws(()=>c.validateQuery(new URLSearchParams(q)));assert.doesNotThrow(()=>c.validateQuery(new URLSearchParams('collection=gold&collection=silver&category=silver-payal&q=lotus&limit=16')));});
test('duplicates are removed without replacing visible identities',()=>{assert.deepEqual(c.uniqueCards([card],[card,{...card,public_id:'second'}]).map(p=>p.public_id),['public-123','second']);});
const source=ts.transpileModule(read('src/lib/server/catalogue.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace("'../catalogue-contract'",JSON.stringify(moduleUrl));const server=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('gateway fixed-origin allowlist rejects owner paths and cannot forward secrets',async()=>{for(const path of ['admin/me','products/../admin','https://evil.test/','products/a/b','products/%2fadmin'])assert.throws(()=>server.resolveRoute(path));process.env.CATALOGUE_API_BASE_URL='http://127.0.0.1:8042';const old=globalThis.fetch;let options,target;globalThis.fetch=async(url,init)=>{target=String(url);options=init;return Response.json(envelope);};try{await server.catalogueGet('products',new URLSearchParams('limit=16'));assert.equal(target,'http://127.0.0.1:8042/api/v1/products?limit=16');assert.deepEqual(options.headers,{Accept:'application/json'});assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');}finally{globalThis.fetch=old;delete process.env.CATALOGUE_API_BASE_URL;}});
test('gateway preserves outages, cursor and rate status while removing provider error details',async()=>{process.env.CATALOGUE_API_BASE_URL='http://127.0.0.1:8042';const old=fetch;try{for(const [status,code]of [[503,'SERVICE_UNAVAILABLE'],[429,'RATE_LIMITED'],[404,'NOT_FOUND'],[400,'INVALID_CURSOR']]){globalThis.fetch=async()=>Response.json({error:{code,message:'PRIVATE'}},{status});await assert.rejects(server.catalogueGet('products'),e=>e.status===status&&e.code===code&&!e.message.includes('PRIVATE'));}globalThis.fetch=async()=>new Response('x'.repeat(1048577),{headers:{'Content-Type':'application/json'}});await assert.rejects(server.catalogueGet('products'),e=>e.status===503);}finally{globalThis.fetch=old;delete process.env.CATALOGUE_API_BASE_URL;}});
test('fixture media cannot be enabled in hosted environments',async()=>{process.env.CATALOGUE_API_BASE_URL='http://127.0.0.1:8043';process.env.CATALOGUE_TEST_MEDIA_ORIGIN='http://127.0.0.1:8043';process.env.VERCEL='1';try{await assert.rejects(server.catalogueGet('products'),e=>e.status===503);}finally{delete process.env.CATALOGUE_API_BASE_URL;delete process.env.CATALOGUE_TEST_MEDIA_ORIGIN;delete process.env.VERCEL;}});
import qrcode from 'qrcode-generator';import jsQR from 'jsqr';
test('exact product QR decodes independently to the canonical identity',async()=>{const compiled=ts.transpileModule(read('src/lib/product-qr.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace("import qrcode from 'qrcode-generator';",'const qrcode=globalThis.__qrTestFactory;');globalThis.__qrTestFactory=qrcode;const {productQr}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));delete globalThis.__qrTestFactory;const url='https://diamondjewellers.shop/product/abcdefgh-1234';const qr=productQr(url);const scale=8,width=qr.size*scale,pixels=new Uint8ClampedArray(width*width*4).fill(255);qr.modules.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const n=(((y+4)*scale+dy)*width+(x+4)*scale+dx)*4;pixels[n]=pixels[n+1]=pixels[n+2]=0;}}));const decoded=jsQR(pixels,width,width);assert.equal(decoded?.data,url);});
test('sharing rejects changed origins, query strings and non-product URLs',async()=>{const compiled=ts.transpileModule(read('src/lib/product-share.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;const {exactProductUrl}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));assert.equal(exactProductUrl('/product/public-id','https://diamondjewellers.shop'),'https://diamondjewellers.shop/product/public-id');for(const url of ['https://evil.test/product/a','javascript:alert(1)','/product/a?private=x','/admin'])assert.throws(()=>exactProductUrl(url,'https://diamondjewellers.shop'));});
test('share cancellation is neutral; unsupported and failed sharing offer fallback; clipboard denial is recoverable',async()=>{const source=ts.transpileModule(read('src/lib/product-share.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;const {nativeProductShare,copyProductLink}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));assert.equal(await nativeProductShare(undefined,'name','url'),'fallback');assert.equal(await nativeProductShare(async()=>{throw new DOMException('Cancelled','AbortError');},'name','url'),'cancelled');assert.equal(await nativeProductShare(async()=>{throw Error('No service');},'name','url'),'fallback');let copied;assert.equal(await copyProductLink({writeText:async value=>{copied=value;}},'canonical-url'),true);assert.equal(copied,'canonical-url');assert.equal(await copyProductLink({writeText:async()=>{throw Error('Denied');}},'canonical-url'),false);});

test('category responses keep the collection that supplied them and omit empty branches', async () => {
  const page = ts.transpileModule(read('src/lib/server/catalogue-page.ts'), { compilerOptions:{
    target:ts.ScriptTarget.ES2022, module:ts.ModuleKind.ESNext
  }}).outputText
    .replace("'../catalogue-contract'",JSON.stringify(moduleUrl))
    .replace("'./catalogue'",JSON.stringify('data:text/javascript;base64,'+Buffer.from(
      'export {CatalogueFailure} from '+JSON.stringify(moduleUrl)+';export const catalogueGet=globalThis.__pageGet'
    ).toString('base64')));
  const requested=[];
  globalThis.__pageGet=async (path,p)=>{
    if(path==='collections')return {data:[{slug:'gold',count:1},{slug:'silver',count:2},{slug:'devotional',count:0}]};
    if(path==='categories'){
      const slug=p.get('collection');
      requested.push(slug);
      return {data:[{slug:'rings',id:slug+'-rings',count:1},{slug:'chains',count:0}]};
    }
    return {data:[],meta:{total:0}};
  };
  try {
    const {cataloguePage}=await import('data:text/javascript;base64,'+Buffer.from(page).toString('base64'));
    const result=await cataloguePage(new URL('http://127.0.0.1/collections'));
    assert.equal(result.error,null);
    assert.deepEqual(requested,['gold','silver']);
    assert.deepEqual(result.categories.map(row=>[row.slug,row.collectionSlug]),[['rings','gold'],['rings','silver']]);
    const silver=await cataloguePage(new URL('http://127.0.0.1/collections/silver'),'silver');
    assert.deepEqual(silver.categories.map(row=>row.id),['silver-rings']);
  } finally {delete globalThis.__pageGet;}
});

test('only a protected preview includes same-site cookies on the browser catalogue request',async()=>{
  const opts={target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext};
  const mod=ts.transpileModule(read('src/lib/public-catalogue.ts'),{compilerOptions:opts}).outputText
    .replace('./catalogue-contract',moduleUrl);
  const priorFetch=globalThis.fetch,priorLocation=globalThis.location;
  try {
    globalThis.location=new URL('https://preview.example/');
    for (const preview of ['0','1']){
      const src=mod.replace('import.meta.env.PUBLIC_PROTECTED_PREVIEW',JSON.stringify(preview));
      const {publicGet}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
      globalThis.fetch=async(url,options)=>{
        assert.equal(url,'/api/catalogue/products?q=payal');
        assert.equal(options.credentials,preview==='1'?'same-origin':'omit');
        assert.equal(options.mode,'same-origin');
        assert.equal(options.redirect,'error');
        return Response.json(envelope);
      };
      assert.equal((await publicGet('products',new URLSearchParams({q:'payal'}))).data.length,1);
    }
  } finally {
    globalThis.fetch=priorFetch;
    if(priorLocation===undefined)delete globalThis.location;else globalThis.location=priorLocation;
  }
});
