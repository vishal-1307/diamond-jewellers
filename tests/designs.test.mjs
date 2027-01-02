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
  assert.equal(data.length,628);
  assert.equal(new Set(data.map(d=>d.code)).size,data.length);
  assert.equal(new Set(data.map(d=>d.name.toLowerCase())).size,data.length);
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
  assert.equal(hashes.size,data.reduce((n,d)=>n+(d.sheet?3:4),0));
});
test('common in-shop terms distinguish neck chains, anklets, toe rings and finger rings',()=>{
  for(const [q,type,metal] of [
    ['neck chain','Chains'],['chandi ki bichhiya','Bichhiya','Silver'],['पायल','Payal'],
    ['gold rings','Rings','Gold'],['अंगूठी','Rings'],['silver ring','Rings','Silver'],
    ['toe rings','Bichhiya'],['nose ring','Nath'],['nose pins','Nose pins'],['bracelets','Bracelets'],
    ['नथ','Nath'],['नाक की कील','Nose pins'],['pendants','Pendants'],['gold lockets','Pendants','Gold'],['thushi','Necklaces'],['ठुशी','Necklaces']
  ]){
    const found=data.filter(d=>gallery.matchesDesign(d,q));
    const expected=data.filter(d=>d.type===type&&(!metal||d.collection===metal));
    assert.ok(expected.length>0,q);
    assert.deepEqual(found.map(d=>d.code),expected.map(d=>d.code),q);
  }
  for(const q of ['chain bracelet','chain bracelets','चेन ब्रेसलेट']){
    assert.deepEqual(data.filter(d=>gallery.matchesDesign(d,q)).map(d=>d.code).sort(),
      ['SL-BR01','SL-BR02','SL-BR04','SL-BR05','SL-BR07']);
  }
  for(const query of ['gold bali','baali','बाली']){
    const hoops=data.filter(d=>gallery.matchesDesign(d,query));
    assert.equal(hoops.filter(d=>d.style==='Drop bali').length,18);
    assert.equal(hoops.filter(d=>d.style==='Small bali').length,54);
    assert.ok(hoops.every(d=>d.type==='Earrings'));
  }
  for(const query of ['naak ki bali','नाक की बाली']){
    assert.deepEqual(data.filter(d=>gallery.matchesDesign(d,query)),data.filter(d=>d.type==='Nath'));
  }
  const straps=data.filter(d=>gallery.matchesDesign(d,'strap bracelet'));
  assert.equal(straps.length,18);
  assert.ok(straps.every(d=>d.style==='Strap bracelet'));
  for(const q of ['dholna','ढोलना']){
    assert.deepEqual(data.filter(d=>gallery.matchesDesign(d,q)).map(d=>d.code).sort(),
      ['GL-PD01','GL-PD02','GL-PD03','GL-PD04']);
  }
  for(const [q,code] of [['मैथिली','GL-MT01'],['मैथिली','GL-NT01'],['blue bichiya','SL-B05'],
    ['GL R107','GL-R107'],['GLBR18','GL-BR18'],['GL NP36','GL-NP36'],['gulabi dil bali','GL-J114'],['GL J109','GL-J109'],['dolphin','GL-PD06'],['GLPS57','GL-PS57'],['GL MT01','GL-MT01'],['SLP05','SL-P05'],['titli','GL-J10'],['earrings pendant','GL-PS39'],['bichhiya हरा','SL-B32'],['GL R42','GL-R42'],['rassi','SL-C16']]){
    assert.ok(data.some(d=>d.code===code&&gallery.matchesDesign(d,q)),q);
  }
  for(const query of ['patli chain','पतली चेन','thin chain']) {
    const hits=data.filter(d=>gallery.matchesDesign(d,query));
    assert.ok(hits.every(d=>d.type==='Chains'));
    assert.ok(hits.some(d=>d.code==='SL-C09')&&hits.some(d=>d.code==='SL-C01'));
    assert.ok(!hits.some(d=>d.code==='SL-C16'));
  }
  for(const query of ['gold','sone','सोना']){
    assert.ok(!data.some(d=>d.collection==='Silver'&&gallery.matchesDesign(d,query)));
  }
  assert.equal(data.filter(d=>gallery.matchesDesign(d,'silver thushi')).length,19);
  assert.equal(data.filter(d=>gallery.matchesDesign(d,'चांदी ठुशी')).length,19);
  for(const item of data) {
    for(const q of [item.name,item.code.replace('-',' ')]){
      assert.ok(gallery.matchesDesign(item,q),q);
    }
    assert.deepEqual(data.filter(d=>gallery.matchesDesign(d,item.code.replace('-',''))),[item],item.code);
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
  const legacy=['GL-J03','GL-MT01','SL-B05','SL-P05'];
  for(const code of legacy)assert.ok(data.some(d=>!d.sheet&&d.code===code),code);
  const batch=data.filter(d=>!d.sheet&&!legacy.includes(d.code));
  assert.equal(batch.length,600);
  const groups={'Rings':105,'Earrings':178,'Chains':14,'Payal':28,'Bichhiya':58,'Bracelets':25,'Bangles':8,
    'Nose pins':82,'Pendants':22,'Pendant sets':57,'Nath':3,'Necklaces':19,'Maang tikka':1};
  for(const [type,count] of Object.entries(groups))assert.equal(batch.filter(d=>d.type===type).length,count,type);
});
