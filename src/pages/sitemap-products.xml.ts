import type {APIRoute} from 'astro';
import {catalogueGet,CatalogueFailure} from '../lib/server/catalogue';
import {isDemo} from '../lib/products';
import {site} from '../config/site';
export const GET:APIRoute=async()=>{
 const headers={'Cache-Control':'no-store','Content-Type':'application/xml; charset=utf-8','X-Robots-Tag':'noindex'};
 if(isDemo)return new Response('',{status:404,headers});
 if(!process.env.CATALOGUE_API_BASE_URL&&!import.meta.env.CATALOGUE_API_BASE_URL)return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',{headers});
 try{const seen=new Set<string>(),cursors=new Set<string>();let cursor:string|null=null;do{const p=new URLSearchParams({limit:'16',sort:'name'});if(cursor)p.set('cursor',cursor);const r=await catalogueGet('products',p);for(const product of r.data)seen.add(product.public_id);cursor=r.meta.next_cursor??null;if(cursor){if(cursors.has(cursor)||cursors.size>=125)throw new CatalogueFailure(503,'SERVICE_UNAVAILABLE');cursors.add(cursor);}}while(cursor);
 return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[...seen].map(id=>'<url><loc>'+new URL('/product/'+id,site.url).href+'</loc></url>').join('')+'</urlset>',{headers});
 }catch{return new Response('<?xml version="1.0" encoding="UTF-8"?><error>Catalogue temporarily unavailable</error>',{status:503,headers:{...headers,'Retry-After':'60'}});}
};
