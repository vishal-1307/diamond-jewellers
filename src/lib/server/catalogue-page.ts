import {catalogueGet,CatalogueFailure} from './catalogue';
import {validateQuery,type PublicCollection,type PublicCategory} from '../catalogue-contract';
export async function cataloguePage(url:URL,scope?:string){
let initial:any[]=[],meta:any={request_id:'local',total:0,next_cursor:null,limit:16,facets:{}},error:{status:number;code:string}|null=null,collections:PublicCollection[]=[],categories:PublicCategory[]=[];
try{
 const query=new URLSearchParams(url.search);if(scope){if(query.has('collection')&&query.getAll('collection').some(v=>v!==scope))throw new CatalogueFailure(400,'INVALID_QUERY');query.set('collection',scope);}validateQuery(query);
 const [listing,groups]=await Promise.all([catalogueGet('products',query),catalogueGet('collections'),catalogueGet('site')]);initial=listing.data;meta=listing.meta;collections=groups.data;
 const active=collections.filter(c=>c.count>0&&(!scope||c.slug===scope));const responses=await Promise.all(active.map(c=>catalogueGet('categories',new URLSearchParams({collection:c.slug}))));categories=responses.flatMap((r,i)=>r.data.filter((category:PublicCategory)=>category.count>0).map((category:PublicCategory)=>({...category,collectionSlug:active[i].slug})));
}catch(e){const failure=e instanceof CatalogueFailure?e:new CatalogueFailure(503,'SERVICE_UNAVAILABLE');error={status:failure.status,code:failure.code};}
return{initial,meta,error,collections,categories,initialQuery:(()=>{const p=new URLSearchParams(url.search);if(scope)p.set('collection',scope);return p.toString();})()};}
