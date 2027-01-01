// Only the shop's approved, public reference list enters the build.
// Source catalogues and the owner's review register stay outside the project.
import sharp from 'sharp';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
const output = new URL('../public/designs-art/', import.meta.url);
await mkdir(output, {recursive:true});
const designs = JSON.parse(await readFile(new URL('../src/config/designs.json', import.meta.url), 'utf8'));
const slugs = new Set(), codes = new Set(), names = new Set();
const budgets = {220:20000,320:34000,600:110000,960:180000};
const fields = new Set(['slug','code','collection','type','style','name','description','tags','sheet','frame']);
let total=0;
for (const design of designs) {
  const {sheet,frame,slug,code} = design;
  if (!/^[a-z]+(?:-[a-z]+)*$/.test(slug) || !/^[A-Z]{2}-[A-Z]{1,3}\d{2,}$/.test(code)
    || slugs.has(slug) || codes.has(code) || names.has(design.name?.trim().toLowerCase()) || Object.keys(design).some(k=>!fields.has(k))
    || !['collection','style','type','name','description','tags'].every(k=>typeof design[k]==='string'&&design[k].trim())) {
    throw Error('Check design IDs, filenames and public fields for '+code);
  }
  names.add(design.name.trim().toLowerCase());
  slugs.add(slug);
  codes.add(code);
  let source;
  if (sheet !== undefined || frame !== undefined) {
    if (!/^[a-z]+$/.test(sheet) || ![0,1,2,3].includes(frame)) throw Error('Invalid lookbook frame');
    const input=await readFile(new URL('../src/assets/lookbook/'+sheet+'.png',import.meta.url));
    const {width,height}=await sharp(input).metadata();
    const half=Math.floor(Math.min(width,height)/2);
    const edge=half-12;
    source=sharp(input).extract({left:(frame%2)*half+6,top:Math.floor(frame/2)*half+6,width:edge,height:edge});
  } else {
    source=sharp(await readFile(new URL('../src/assets/designs/'+slug+'.webp',import.meta.url)));
    const {width,height}=await source.metadata();
    if(width!==height || width<960) throw Error('Expected square design image of at least 960px for '+code);
  }
  const sizes=sheet?[220,320,600]:[220,320,600,960];
  for (const size of sizes) {
    // Intricate meshwork can cost more than a polished band at the same quality.
    let bytes;
    for (let quality=size<600?79:85;quality>=65;quality-=4) {
      bytes=await source.clone().resize(size,size).webp({quality,effort:5}).toBuffer();
      if(bytes.length<=budgets[size]) break;
    }
    if(bytes.length>budgets[size]) throw Error('Image exceeds size budget for '+code+' at '+size+'px');
    await writeFile(new URL(slug+'-'+size+'.webp',output),bytes);
    total+=bytes.length;
  }
}
console.log('Prepared '+codes.size+' design references ('+Math.round(total/1024)+' KiB across all sizes).');
