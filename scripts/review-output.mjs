import assert from 'node:assert/strict';
import {readFile, readdir, unlink} from 'node:fs/promises';
import {join, sep, resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

// Astro emits client chunks even for data-dependent pages with no static paths.
// Only upload the client bundles referenced by this build's actual pages.
export async function checkReview(dir, site) {
  const root = fileURLToPath(dir);
  const files = (await readdir(root,{recursive:true,withFileTypes:true}))
    .filter(item=>!item.isDirectory()).map(item=>{
      assert(item.isFile(), 'Review output must contain regular files only.');
      return join(item.parentPath,item.name).slice(root.length).split(sep).join('/');
    });
  const read = f=>readFile(join(root,f),'utf8');
  const designs = JSON.parse(await readFile(new URL('../src/config/designs.json',import.meta.url),'utf8'));
  assert.equal(designs.filter(d=>d.sheet).length,24);
  const approved = designs.filter(d=>!d.sheet);
  assert.equal(approved.length,304);
  const artwork = await readdir(new URL('../src/assets/designs/',import.meta.url));
  assert.deepEqual(artwork.sort(),approved.map(d=>d.slug+'.webp').sort());
  const variants = designs.flatMap(d=>(d.sheet?[220,320,600]:[220,320,600,960]).map(w=>'designs-art/'+d.slug+'-'+w+'.webp'));
  assert.deepEqual(files.filter(f=>f.startsWith('designs-art/')).sort(),variants.sort());
  assert(!files.some(f=>/(?:private catalogue|batch-\d+\.json|approved\/|studio\/|generated\/|prompt\.txt)/i.test(f)));
  assert(!files.some(f=>/\.(pdf|csv|zip)$/i.test(f)||/(?:register\.json|originals\/|thumbs\/|selected\/)/i.test(f)));
  assert.deepEqual(JSON.parse(await read('products.json')),[]);
  assert(!files.some(f=>/^(?:product|api|admin)\/|(?:^|\/)\.|\.map$/.test(f)));
  assert(!/class="floating-whatsapp"|<header>|<footer>/.test(await read('showroom.html')));
  const map = await read('sitemap-0.xml');
  const pages = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]));
  assert.equal(pages.length,14+designs.length);
  for(const page of pages) {
    assert.equal(page.origin,site);
    const html = await read(page.pathname==='/'?'index.html':page.pathname.slice(1)+'.html');
    assert(html.includes('content="noindex, nofollow"'),page.href);
    assert(!/class="review-strip"|Enquiries stay on this device/i.test(html),page.href);
    assert(html.includes('name="theme-color" content="#ffffff"'),page.href);
    assert(html.includes('class="floating-whatsapp" href="/custom#preview"'),page.href);
    assert(html.includes('property="og:url" content="'+page.href+'"'),page.href);
  }
  for(const design of designs) {
    const detail = await read('designs/'+design.slug+'.html');
    assert(detail.includes(design.code) && detail.includes('AI design reference'));
    assert(!/DJ-[GS]\d{2}-\d{3}-\d{3}/.test(detail),'Private ID in '+design.code);
  }
  let content = (await Promise.all(files.filter(f=>f.endsWith('.html')).map(read))).join('\n');
  assert(!/href="(?:tel:|mailto:|https:\/\/wa\.me\/)/i.test(content));
  const chunks = new Set(files.filter(f=>f.startsWith('_astro/')));
  for(;;) {
    const used = [...chunks].filter(f=>content.includes(f.slice('_astro/'.length)));
    if(!used.length)break;
    for(const f of used){chunks.delete(f);content+='\n'+await read(f);}
  }
  assert(!/diamondjewellers\.shop|[a-z0-9-]+-staging[.]onrender[.]com|CLERK_SECRET_KEY|\/api\/admin|\/admin\/|https:\/\/wa\.me\/91/.test(content));
  // In Git builds, Vercel serves the entire output directory. Prune only
  // unreferenced Astro-generated bundles in this dedicated static build.
  const generated = fileURLToPath(new URL('../dist-review/_astro',import.meta.url));
  for (const chunk of chunks) {
    const file = resolve(root,chunk);
    assert.equal(dirname(file),generated);
    assert(/\.(?:css|js)$/.test(file),file);
    await unlink(file);
  }
  console.log('Checked '+pages.length+' review URLs and '+designs.length+' illustrations. Excluded '+chunks.size+' unreferenced bundles.');
}
