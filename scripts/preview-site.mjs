// Local preview for the built Vercel adapter. Only expose the static build and known server routes.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {Readable} from 'node:stream';
import {fileURLToPath} from 'node:url';
import app from '../.vercel/output/functions/_render.func/.vercel/output/server/entry.mjs';
const port=Number(process.env.DJ_PREVIEW_PORT||4322);
const origin='http://127.0.0.1:'+port;
const root=fileURLToPath(new URL('../dist/client/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.xml':'application/xml','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.txt':'text/plain','.webmanifest':'application/manifest+json'};
const routes=/^\/(?:api\/(?:catalogue|admin)(?:\/|$)|admin(?:\/|$)|collections(?:\/|$)|product\/|sitemap-products\.xml$)/;
http.createServer(async(req,res)=>{
 try{
  if(req.headers.host!=='127.0.0.1:'+port||!req.url.startsWith('/')||req.url.startsWith('//')){res.writeHead(400).end();return}
  const url=new URL(req.url,origin);
  if(url.origin!==origin){res.writeHead(400).end();return}
  if(url.pathname==='/cart'){res.writeHead(308,{Location:'/saved'}).end();return}
  if(routes.test(url.pathname)){
   const headers=new Headers();
   for(const [name,value] of Object.entries(req.headers))if(value&&!/^(forwarded|x-forwarded-|x-real-ip)/i.test(name))headers.set(name,Array.isArray(value)?value.join(', '):value);
   const response=await app.fetch(new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})}));
   res.statusCode=response.status;
   for(const [key,value] of response.headers)if(key!=='set-cookie')res.setHeader(key,value);
   const cookies=response.headers.getSetCookie();
   if(cookies.length)res.setHeader('Set-Cookie',cookies);
   if(response.body&&req.method!=='HEAD')Readable.fromWeb(response.body).pipe(res);else res.end();
   return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return}
  const relative=decodeURIComponent(url.pathname.slice(1));
  if(relative.includes('\\')||relative.includes(':')||relative.split('/').some(s=>s.startsWith('.'))){res.writeHead(404).end();return}
  const target=path.resolve(root,relative);
  let file;
  for(const candidate of [target,target+'.html',path.join(target,'index.html')]){
   if(!candidate.startsWith(root))continue;
   try{if((await fs.stat(candidate)).isFile()){file=candidate;break}}catch{}
  }
  const status=file&&url.pathname!=='/404'?200:404;
  file??=path.join(root,'404.html');
  if(!(await fs.stat(file).catch(()=>null)))file=path.join(root,'404/index.html');
  const bytes=await fs.readFile(file);
  res.writeHead(status,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':bytes.length});
  res.end(req.method==='HEAD'?undefined:bytes);
 }catch{if(!res.headersSent)res.writeHead(503,{'Cache-Control':'no-store'});res.end('Preview unavailable.')}
}).listen(port,'127.0.0.1',()=>console.log('Diamond Jewellers preview '+origin));
