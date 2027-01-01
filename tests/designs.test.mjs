import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {zipSync} from 'fflate';
import {csv, entries, header, readBatch} from '../src/lib/import-drafts.ts';

const text=p=>readFileSync(p,'utf8');
const data=JSON.parse(text('src/config/designs.json'));
const source=text('src/lib/designs.ts').replace("import data from '../config/designs.json';",'const data='+JSON.stringify(data)+';');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const gallery=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));

test('Approved design references have distinct files, stable links, disclosures and no commerce markup',()=>{
  const map=text('dist/client/sitemap-0.xml');
  assert.doesNotMatch(map,/\/(?:showroom|saved|admin)(?:\/|<)/);
  const hashes=new Set();
  const budgets={220:20000,320:34000,600:110000,960:180000};
  assert.equal(new Set(data.map(d=>d.code)).size,28);
  for(const d of data){
    const path=gallery.designPath(d);
    assert.ok(map.includes(path+'<')||map.includes(path+'/<'),path);
    assert.equal(gallery.productPath(gallery.ideaProduct(d)),path);
    const html=text('dist/client'+path+'/index.html');
    assert.ok(html.includes(d.code)&&html.includes('ImageObject')&&html.includes('AI'),d.slug);
    assert.doesNotMatch(html,/"@type"\s*:\s*"(?:Product|Offer|AggregateRating)"/);
    for(const width of d.sheet?[220,320,600]:[220,320,600,960]){
      const bytes=readFileSync('dist/client'+gallery.designImage(d,width));
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
      assert.ok(bytes.length<=budgets[width],d.code+' '+width);
      hashes.add(createHash('sha256').update(bytes).digest('hex'));
    }
  }
  assert.equal(hashes.size,88);
});
test('common in-shop terms distinguish neck chains, anklets, toe rings and finger rings',()=>{
  for(const [q,type,n] of [['patli chain','Chains',4],['chandi ki bichhiya','Bichhiya',5],['पायल','Payal',5],
    ['gold rings','Rings',2],['अंगूठी','Rings',4],['silver ring','Rings',2],['toe rings','Bichhiya',5],['मैथिली','Maang tikka',1],['blue bichiya','Bichhiya',1],['GL MT01','Maang tikka',1],['SLP05','Payal',1]]){
    const found=data.filter(d=>gallery.matchesDesign(d,q));
    assert.equal(found.length,n,q);
    assert.ok(found.every(x=>x.type===type),q);
  }
});
const taxonomy={collections:[{id:'c',slug:'silver'}],categories:[{id:'a',slug:'silver-payal',collection_id:'c',state:'ACTIVE'}],types:[{id:'p',slug:'payal'}]};
const row='SLV-PYL-0001,"Flower, leaf",silver,silver-payal,payal,"Two ""bells""\nand a leaf"';
const sheet=(body=row)=>new File(['\uFEFF'+header+'\r\n'+body],'items.csv');
const photo=(name='SLV-PYL-0001.jpg')=>new File([zipSync({[name]:new Uint8Array([1,2,3])})],'photos.zip');

test('CSV matches a single design to a ZIP photo and leaves publication fields unset',async()=>{
  const [item]=await readBatch(sheet(),[photo()],taxonomy,[]);
  assert.deepEqual(item.problems,[]);
  assert.equal(item.file.name,'SLV-PYL-0001.jpg');
  assert.equal(item.input.name,'Flower, leaf');
  assert.equal(item.input.description,'Two "bells"\nand a leaf');
  assert.ok(!('availability' in item.input));
});
test('import stops on duplicate codes, wrong category, mismatched photos and oversize archives',async()=>{
  const rows=await readBatch(sheet(row+'\n'+row),[],taxonomy,[]);
  assert.ok(rows.every(r=>r.problems.includes('Duplicate code')));
  assert.ok((await readBatch(sheet(),[],taxonomy,['SLV-PYL-0001']))[0].problems.length);
  assert.ok((await readBatch(sheet(row.replace('silver-payal','gold-rings')),[],taxonomy,[]))[0].problems.length);
  await assert.rejects(readBatch(sheet(),[photo('SLV-OTHER.jpg')],taxonomy,[]));
  await assert.rejects(readBatch(sheet(),[photo('folder/SLV-PYL-0001.jpg')],taxonomy,[]));
  assert.throws(()=>entries(zipSync({'A-123.png':new Uint8Array(4_000_001)}),false));
  assert.throws(()=>csv('a,"unterminated'));
});

test('gallery keeps public design references distinct from shop stock and private sources',()=>{
  const page=text('dist/client/designs/index.html');
  assert.match(page,/no photos of shop stock/);
  assert.match(page,/aria-label="Jewellery type"/);
  assert.match(page,/aria-label="Design style"/);
  assert.match(page,/data-more/);
  for(const d of data){
    assert.ok(d.style && d.type && d.collection);
    assert.ok(!Object.keys(d).some(k=>['sku','source','page','pdf','supplier','price','stock','weight'].includes(k)));
    assert.ok(gallery.matchesDesign(d,d.code.replace('-',' ')));
  }
  assert.deepEqual(data.filter(d=>!d.sheet).map(d=>d.code).sort(),['GL-J03','GL-MT01','SL-B05','SL-P05']);
});
