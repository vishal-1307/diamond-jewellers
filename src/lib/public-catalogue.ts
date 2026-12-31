import {parseEnvelope,CatalogueFailure} from './catalogue-contract';
export async function publicGet(path:string,query=new URLSearchParams(),signal?:AbortSignal){
  // A protected preview needs its access cookie on the browser-to-site hop.
  // The server gateway independently builds a credential-free upstream request.
  const response=await fetch('/api/catalogue/'+path+(query.size?'?'+query:''),{
    cache:'no-store', mode:'same-origin', redirect:'error',
    credentials:import.meta.env.PUBLIC_PROTECTED_PREVIEW==='1'?'same-origin':'omit', signal,
  });
  const body=await response.json();if(!response.ok)throw new CatalogueFailure(response.status,body.error?.code??'SERVICE_UNAVAILABLE');const kind=path==='products'?'products':path==='featured'?'featured':path==='categories'?'categories':path==='collections'?'collections':path.endsWith('/similar')?'similar':path==='site'?'site':'detail';let local:string|undefined;if(location.hostname==='127.0.0.1'&&kind==='detail')local=body.data?.images?.map((i:any)=>Object.values(i.urls??{})[0]).find((u:any)=>typeof u==='string'&&u.startsWith('http://127.0.0.1:'))?.replace(/\/(?:fixture-media|api\/v1\/media)\/.*$/,'');if(location.hostname==='127.0.0.1'&&['products','featured','similar'].includes(kind))local=body.data?.flatMap((p:any)=>Object.values(p.primary_image?.urls??{})).find((u:any)=>typeof u==='string'&&u.startsWith('http://127.0.0.1:'))?.replace(/\/(?:fixture-media|api\/v1\/media)\/.*$/,'');return parseEnvelope(kind,body,local);}
