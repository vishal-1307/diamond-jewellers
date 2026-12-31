/** Private gateway: Clerk session JWT is verified by FastAPI on every operation. */
export class AdminFailure extends Error {
  constructor(public status:number,public code:string,public fields:{path:string;message:string}[]=[]){super(code);}
}
const uuid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const routes:[RegExp,string[]][]=[
  [/^(?:me|taxonomy|dashboard|audit|sessions)$/,['GET']],
  [/^products$/,['GET','POST']],
  [new RegExp(`^products/${uuid}$`),['GET','PATCH']],
  [new RegExp(`^products/${uuid}/(?:transition|submit|approve|return-draft|revisions/${uuid}/publish)$`),['POST']],
  [new RegExp(`^products/${uuid}/(?:availability|images|specifications|materials|similar)$`),['PUT']],
  [/^categories$/,['GET','POST']],[new RegExp(`^categories/${uuid}$`),['PATCH']],
  [/^media$/,['GET']],[/^media\/upload$/,['POST']],
  [new RegExp(`^media/${uuid}/review$`),['POST']],
  [new RegExp(`^media/${uuid}/preview$`),['GET']],
  [new RegExp(`^media/${uuid}$`),['DELETE']],
  [/^featured\/homepage$/,['GET','PUT']],
  [/^sessions\/sess_[A-Za-z0-9]{1,100}$/,['DELETE']],
];
export function adminRoute(path:string,method:string){const entry=routes.find(([pattern])=>pattern.test(path));if(!entry)throw new AdminFailure(404,'NOT_FOUND');if(!entry[1].includes(method))throw new AdminFailure(405,'METHOD_NOT_ALLOWED');}
export function adminOrigin(){const value=process.env.ADMIN_SITE_ORIGIN;if(!value)throw new AdminFailure(503,'OWNER_NOT_CONFIGURED');let u:URL;try{u=new URL(value);}catch{throw new AdminFailure(503,'OWNER_NOT_CONFIGURED');}if(u.origin!==value||u.username||u.password||!(u.protocol==='https:'||u.protocol==='http:'&&u.hostname==='127.0.0.1'))throw new AdminFailure(503,'OWNER_NOT_CONFIGURED');return value;}
function apiBase(){const value=process.env.CATALOGUE_API_BASE_URL;if(!value)throw new AdminFailure(503,'OWNER_NOT_CONFIGURED');let u:URL;try{u=new URL(value);}catch{throw new AdminFailure(503,'OWNER_NOT_CONFIGURED');}if(u.pathname!=='/'||u.search||u.hash||u.username||u.password||!(u.protocol==='https:'||u.protocol==='http:'&&u.hostname==='127.0.0.1'))throw new AdminFailure(503,'OWNER_NOT_CONFIGURED');return u;}
export function sessionCookie(request:Request){const match=request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith('__session='));const value=match?.slice(10);if(!value||value.length>8192||!/^[A-Za-z0-9_.-]+$/.test(value))throw new AdminFailure(401,'AUTH_REQUIRED');return value;}
// Render's free preview may briefly return a gateway error or a wake-up
// page. Retry only the read-only owner check, under the same overall timer.
async function fetchOwnerCheck(target:URL, options:RequestInit, allowRetry:boolean) {
  const pauses = [1200, 3200];
  for(let attempt=0;;attempt++){
    const retry = allowRetry && attempt < pauses.length && !options.signal?.aborted;
    try {
      const response = await fetch(target, options);
      const waking = [502,503,504].includes(response.status)
        || (response.ok && response.headers.get('content-type')?.includes('text/html'));
      if(!retry || !waking) return response;
      await response.body?.cancel();
    } catch (error) {
      if(!retry || options.signal?.aborted || !(error instanceof TypeError)) throw error;
    }
    await new Promise(resolve=>setTimeout(resolve, pauses[attempt]));
    options.signal?.throwIfAborted();
  }
}

export async function adminFetch(request:Request,path:string,method='GET',body?:Uint8Array,query=''){
  adminRoute(path,method);const token=sessionCookie(request);
  if(query.length>4096)throw new AdminFailure(400,'INVALID_QUERY');
  const headers=new Headers({Accept:'application/json',Authorization:'Bearer '+token});
  if(!['GET','HEAD'].includes(method)){
    const origin=adminOrigin();if(request.headers.get('origin')!==origin)throw new AdminFailure(403,'ORIGIN_REJECTED');headers.set('Origin',origin);
    headers.set('Content-Type',path==='media/upload'?'application/octet-stream':'application/json');
    for(const name of ['idempotency-key','if-match',...(path==='media/upload'?['x-image-provenance','x-upload-filename','x-source-note']:[])]){const value=request.headers.get(name);if(value)headers.set(name,value);}
  }
  const target=new URL('/api/v1/admin/'+path,apiBase());target.search=query;
  const stagingRead=method==='GET' && process.env.VERCEL_ENV==='preview' && target.hostname.endsWith('.onrender.com');
  const timeoutMs=stagingRead?65000:path==='media/upload'?30000:7000;
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),timeoutMs);
  try{
    const response=await fetchOwnerCheck(target,{
      method,headers,body:body as BodyInit|undefined,cache:'no-store',redirect:'error',
      credentials:'omit',signal:abort.signal,
    },stagingRead && path==='me');
    const max=path.endsWith('/preview')?1_000_000:2_000_000;
    const reader=response.body?.getReader();if(!reader)throw new AdminFailure(503,'INVALID_RESPONSE');let size=0;const chunks:Uint8Array[]=[];
    for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>max){await reader.cancel();throw new AdminFailure(503,'INVALID_RESPONSE');}chunks.push(chunk.value);}
    const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
    if(!response.ok){let code='OWNER_SERVICE_UNAVAILABLE',fields=[];try{const error=JSON.parse(new TextDecoder().decode(bytes)).error;code=typeof error?.code==='string'&&/^[A-Z_]{1,60}$/.test(error.code)?error.code:code;fields=Array.isArray(error?.fields)?error.fields.slice(0,40).map((x:any)=>({path:typeof x.path==='string'?x.path.slice(0,160):'',message:'Review this value.'})):[];}catch{}
      throw new AdminFailure([400,401,403,404,405,408,409,413,415,422,428,429,503].includes(response.status)?response.status:503,code,fields);
    }
    if(path.endsWith('/preview')){if(response.headers.get('content-type')!=='image/webp')throw new AdminFailure(503,'INVALID_RESPONSE');return {bytes,contentType:'image/webp',status:response.status};}
    let json;try{json=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new AdminFailure(503,'INVALID_RESPONSE');}
    if(!json||typeof json!=='object'||!('data'in json)||typeof json.meta?.request_id!=='string')throw new AdminFailure(503,'INVALID_RESPONSE');
    return {json,contentType:'application/json',status:response.status};
  }catch(error){if(error instanceof AdminFailure)throw error;throw new AdminFailure(503,'OWNER_SERVICE_UNAVAILABLE');}
  finally{clearTimeout(timer);abort.abort();}
}
export async function requireAdmin(request:Request){const me=(await adminFetch(request,'me')).json.data;if(!me||!new RegExp('^'+uuid+'$').test(me.id)||!['OWNER','EDITOR'].includes(me.role)||!me.capabilities||typeof me.capabilities!=='object')throw new AdminFailure(503,'INVALID_RESPONSE');return me as {id:string;role:'OWNER'|'EDITOR';capabilities:Record<string,unknown>};}
export const privateHeaders={'Cache-Control':'private, no-store','Vary':'Cookie','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
