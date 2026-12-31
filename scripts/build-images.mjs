// Typographic identity assets plus internally documented original AI editorial imagery.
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
const image = (width, height, size) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#F7F1E7"/><g fill="#35251F" text-anchor="middle" font-family="Georgia,serif"><text x="50%" y="42%" font-size="${size}">DIAMOND</text><text x="50%" y="55%" font-size="${size}">JEWELLERS</text><text x="50%" y="70%" font-family="Arial,sans-serif" font-size="${size * .4}">A Legacy Since 1995</text></g></svg>`);
await sharp(image(1200, 630, 68)).jpeg({ quality: 85 }).toFile(path.join(publicRoot, 'og/default.jpg'));
for (const size of [192, 512]) await sharp(image(size, size, size * .09)).png().toFile(path.join(publicRoot, `icons/icon-${size}.png`));
await sharp(image(512, 512, 42)).png().toFile(path.join(publicRoot, 'icons/icon-maskable-512.png'));
for (const slug of ['gold-editorial','silver-editorial','devotional-editorial','gifts-editorial','detail-editorial-v2']) {
  for (const width of [480,900,1536]) {
    await sharp(path.join(root,`src/assets/editorial/${slug}.png`)).rotate().resize({width,withoutEnlargement:true}).webp({quality:82,effort:5}).toFile(path.join(publicRoot,`editorial/${slug}-${width}.webp`));
  }
}
console.log('Generated four typographic identity assets and fifteen editorial WebP derivatives; zero inventory records.');
