import type {APIRoute} from 'astro';
import {adminFetch,AdminFailure,privateHeaders} from '../../../lib/server/admin';
import {isDemo} from '../../../lib/products';
export function getStaticPaths(){return [];}
export const ALL:APIRoute=async({request,params})=>{
  if(isDemo)return new Response(null,{status:404,headers:privateHeaders});
  try{
    const path=params.path??'';let body:Uint8Array|undefined;
    if(path==='logout'){
      const {adminOrigin,sessionCookie}=await import('../../../lib/server/admin');
      if(request.method!=='POST')throw new AdminFailure(405,'METHOD_NOT_ALLOWED');
      sessionCookie(request);if(request.headers.get('origin')!==adminOrigin())throw new AdminFailure(403,'ORIGIN_REJECTED');
      const sessions=(await adminFetch(request,'sessions')).json.data;
      const current=Array.isArray(sessions)?sessions.find((x:any)=>x.current&&/^sess_[A-Za-z0-9]{1,100}$/.test(x.id)):null;
      if(!current)throw new AdminFailure(401,'SESSION_EXPIRED');
      const revoked=await adminFetch(request,'sessions/'+current.id,'DELETE');
      return new Response(JSON.stringify({data:{signed_out:true},meta:revoked.json.meta}),{headers:{...privateHeaders,'Content-Type':'application/json','Set-Cookie':'__session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax'+(new URL(request.url).protocol==='https:'?'; Secure':'')}});
    }
    if(!['GET','HEAD'].includes(request.method)){
      // Reject absent sessions/origins before reading a potentially large body.
      const {sessionCookie,adminOrigin,adminRoute}=await import('../../../lib/server/admin');
      adminRoute(path,request.method);sessionCookie(request);if(request.headers.get('origin')!==adminOrigin())throw new AdminFailure(403,'ORIGIN_REJECTED');
      if(path==='media/upload'){const {requireAdmin}=await import('../../../lib/server/admin');await requireAdmin(request);}
      const max=path==='media/upload'?(process.env.VERCEL||import.meta.env.PROD?4_000_000:10_000_000):65536;const reader=request.body?.getReader();const chunks:Uint8Array[]=[];let size=0;
      if(reader){for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>max){await reader.cancel();throw new AdminFailure(413,'FILE_TOO_LARGE');}chunks.push(chunk.value);}}
      body=new Uint8Array(size);let offset=0;for(const c of chunks){body.set(c,offset);offset+=c.length;}
    }
    const result=await adminFetch(request,path,request.method,body,new URL(request.url).search);
    return new Response(result.bytes??JSON.stringify(result.json),{status:result.status,headers:{...privateHeaders,'Content-Type':result.contentType}});
  }catch(error){const e=error instanceof AdminFailure?error:new AdminFailure(503,'OWNER_SERVICE_UNAVAILABLE');return new Response(JSON.stringify({error:{code:e.code,message:e.status===401?'Sign in again.':e.status===403?'This action is not permitted.':e.status===409?'This item changed or needs review. Refresh and review it before continuing.':'The action could not be completed. Review the fields or retry.',fields:e.fields}}),{status:e.status,headers:{...privateHeaders,'Content-Type':'application/json',...([429,503].includes(e.status)?{'Retry-After':'5'}:{})}});}
};
