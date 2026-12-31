import {spawnSync} from 'node:child_process';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {demoEnabled,validateDemo} from './demo-guard.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
if(process.env.DJ_LOCAL_DEMO!=='1')throw new Error('Set DJ_LOCAL_DEMO=1 explicitly for this local-only build.');
const env={...process.env,DJ_DEMO_BUILD_HELPER:'1',ASTRO_TELEMETRY_DISABLED:'1'};demoEnabled(env);
const data=validateDemo(JSON.parse(await readFile(path.join(root,'demo/catalogue.json'),'utf8')));
for(const p of data)await readFile(path.join(root,`demo/originals/${p.image}.png`));
const astroPackage=JSON.parse(await readFile(path.join(root,'node_modules/astro/package.json'),'utf8'));
const astroBin=path.join('node_modules/astro',astroPackage.bin.astro);
for(const args of [['scripts/build-images.mjs'],[astroBin,'build']]){
 const run=spawnSync(process.execPath,args,{cwd:root,env,stdio:'inherit'});if(run.status!==0)process.exit(run.status??1);
}
const out=path.join(root,'dist-demo/assets/opt');await mkdir(out,{recursive:true});
const derivatives=[];
for(const p of data)for(const width of [400,800,1000]){
 const file=path.join(out,`${p.image}-${width}.webp`);
 await sharp(path.join(root,`demo/originals/${p.image}.png`)).rotate().resize({width,height:Math.round(width*1.25),fit:'cover',position:'centre'}).webp({quality:width===1000?78:82,effort:5}).toFile(file);
 const bytes=await readFile(file);derivatives.push({file:path.relative(root,file),width,height:Math.round(width*1.25),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
await writeFile(path.join(root,'dist-demo/demo-derivatives.json'),JSON.stringify(derivatives,null,2)+'\n');
console.log('Local demo only: 24 references, 72 derivatives, separate dist-demo output. Normal dist and public/products.json untouched.');
