// Shop identity assets and original AI editorial imagery.
import sharp from 'sharp';
import './build-lookbook.mjs';
import { mkdir, rm, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.join(root, 'public');
// Only these pipeline-owned generated directories may be cleaned.
const generated = ['assets/opt', 'og', 'icons', 'editorial'].map((dir) => path.resolve(publicRoot, dir));
for (const directory of generated) {
  if (!directory.startsWith(publicRoot + path.sep)) throw new Error('Unsafe generated path');
  const info = await lstat(directory).catch(() => null);
  if (info?.isSymbolicLink()) throw new Error('Refusing linked output directory');
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
}
// The supplied monogram is vector artwork with no background. Rasterize it
// directly so the transparent areas stay transparent on standard launchers.
const mark = path.join(publicRoot, 'favicon.svg');
const icons = path.join(publicRoot, 'icons');
for (const size of [32, 180, 192, 512]) {
  await sharp(mark, {density:144}).resize(size, size).png().toFile(path.join(icons, `dj-knot-${size}.png`));
}
// Adaptive launchers require a solid base. Fit all ink inside the central
// 80% diameter circle so circular and squircle crops both retain the knot.
const adaptive = await sharp(mark).resize(400,400).png().toBuffer();
await sharp({create:{width:512,height:512,channels:3,background:'#ffffff'}})
  .composite([{input:adaptive,gravity:'centre'}]).removeAlpha().png()
  .toFile(path.join(icons, 'dj-knot-maskable-512.png'));

const signature = await sharp(path.join(publicRoot, 'brand/dj-knot-full.svg'), {density:144})
  .resize({height:550}).png().toBuffer();
await sharp({create:{width:1200,height:630,channels:3,background:'#fffbf5'}})
  .composite([{input:signature,gravity:'centre'}])
  .jpeg({quality:92,chromaSubsampling:'4:4:4'}).toFile(path.join(publicRoot, 'og/default.jpg'));
for (const slug of ['gold-editorial','silver-editorial','devotional-editorial','gifts-editorial','detail-editorial-v2']) {
  for (const width of [480,900,1536]) {
    await sharp(path.join(root,`src/assets/editorial/${slug}.png`)).rotate().resize({width,withoutEnlargement:true}).webp({quality:82,effort:5}).toFile(path.join(publicRoot,`editorial/${slug}-${width}.webp`));
  }
}
console.log('Generated DJ knot app icons, social card and fifteen editorial WebP derivatives; zero inventory records.');
