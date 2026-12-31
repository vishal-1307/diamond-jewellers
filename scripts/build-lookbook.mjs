// Publish each frame of the original AI contact sheets independently.
// These illustrations have their own URLs and never enter the stock or demo feeds.
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const output = new URL('../public/designs-art/', import.meta.url);
await mkdir(output, { recursive: true });
const designs = JSON.parse(await readFile(new URL('../src/config/designs.json', import.meta.url), 'utf8'));
for (const { sheet, frame, slug } of designs) {
  if (!/^[a-z]+$/.test(sheet) || !/^[a-z-]+$/.test(slug) || ![0,1,2,3].includes(frame)) throw Error('Invalid lookbook reference');
  const input = await readFile(new URL('../src/assets/lookbook/'+sheet+'.png',import.meta.url));
  const {width,height} = await sharp(input).metadata();
  const half = Math.floor(Math.min(width,height)/2);
  const edge = half - 12;
  const tile = {left:(frame%2)*half+6,top:Math.floor(frame/2)*half+6,width:edge,height:edge};
  for (const size of [320,600]){
    const bytes = await sharp(input).extract(tile).resize(size,size).webp({quality:88,effort:5}).toBuffer();
    await writeFile(new URL(slug+'-'+size+'.webp',output),bytes);
  }
}
console.log('Prepared', designs.length, 'illustrated references in two sizes.');
