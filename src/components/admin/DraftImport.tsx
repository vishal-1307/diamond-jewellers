import {useState,type SubmitEvent} from 'react';
import {OwnerError,ownerMessage,ownerRequest} from '../../lib/admin-client';
import {designs} from '../../lib/designs';
import {header,readBatch,type Taxonomy} from '../../lib/import-drafts';
import type {Confirm,Feedback} from './OwnerWorkspace';

type Item=Awaited<ReturnType<typeof readBatch>>[number]&{
  keys:string[]; draft?:{id:string;version:number}; asset?:string; complete?:boolean; message?:string;
};
const sample=header+'\r\nSLV-PYL-0001,Floral payal,silver,silver-payal,payal,Small flower panels\r\n';

async function upload(file:File,key:string,source:string,note:string){
  const response=await fetch('/api/admin/media/upload',{method:'POST',body:file,credentials:'same-origin',
    headers:{'Content-Type':'application/octet-stream','Idempotency-Key':key,'X-Image-Provenance':source,
      'X-Upload-Filename':encodeURIComponent(file.name),'X-Source-Note':btoa(String.fromCharCode(...new TextEncoder().encode(note)))}});
  const value=await response.json();
  if(!response.ok||!value.data?.id)throw new OwnerError(response.status,value.error?.code??'INVALID_RESPONSE');
  return value.data.id as string;
}

export default function DraftImport({taxonomy,uploads,confirm,feedback,refresh}:{
  taxonomy:Taxonomy;uploads:boolean;confirm:Confirm;feedback:Feedback;refresh:()=>void;
}){
  const [rows,setRows]=useState<Item[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [source,setSource]=useState(''),[note,setNote]=useState('');
  const remaining=rows.filter(r=>!r.complete).length;
  async function preview(e:SubmitEvent<HTMLFormElement>){
    e.preventDefault();setError('');setRows([]);setBusy(true);
    const form=new FormData(e.currentTarget);
    const images=(form.getAll('photos') as File[]).filter(f=>f.name);
    try{
      if(images.length&&(!source||!note.trim()))throw new Error('Select the image source and describe your permission to use the photos.');
      const batch=await readBatch(form.get('sheet') as File,images,taxonomy,designs.map(d=>d.code));
      setRows(batch.map(r=>({...r,keys:[crypto.randomUUID(),crypto.randomUUID(),crypto.randomUUID()]})));
    }catch(err){setError(err instanceof Error?err.message:'Check the spreadsheet and try again.');}
    finally{setBusy(false);}
  }
  async function create(){
    if(!remaining||rows.some(r=>r.problems.length)||busy)return;
    if(!await confirm('Save private drafts?','Process '+remaining+' unfinished rows. Existing designs stay unchanged. You will review and publish each draft separately.'))return;
    setBusy(true);setError('');
    const work=rows.map(row=>({...row}));
    for(const item of work){
      if(item.complete)continue;
      item.message='Saving…';setRows(work.map(r=>({...r})));
      try{
        const draft=item.draft??(await ownerRequest('products','POST',item.input,undefined,undefined,item.keys[0])).data;
        item.draft=draft;
        if(item.file){
          item.asset??=await upload(item.file,item.keys[1],source,note.trim());
          await ownerRequest('products/'+draft.id+'/images','PUT',{images:[
            {asset_id:item.asset,alt:item.input.name,is_primary:true,view_kind:'PRIMARY'}
          ]},draft.version,undefined,item.keys[2]);
        }
        item.complete=true;item.message='Private draft saved';
      }catch(err){
        item.message=(item.draft?'Draft saved, image pending. ':'')+ownerMessage(err);
        if(!(err instanceof OwnerError)||[401,403,429,503].includes(err.status))break;
      }
    }
    const done=work.filter(r=>r.complete).length;
    setRows(work);setBusy(false);
    feedback(done+' of '+work.length+' rows saved completely. Review drafts before publishing.',done<work.length);
    if(work.some(r=>r.draft))refresh();
  }
  return <details className="owner-panel">
    <summary style={{cursor:'pointer',fontWeight:700}}>Import private drafts from Excel or CSV</summary>
    <p className="owner-intro">Use one sheet with up to 12 rows. Replace the example row. Each new code must be unique. A code already in use will be rejected when you save.</p>
    <a className="owner-link" download="design-template.csv" href={'data:text/csv;charset=utf-8,'+encodeURIComponent(sample)}>Download CSV template</a>
    <details><summary>Collection, category and type values</summary>
      {taxonomy.collections.map(c=><p className="owner-code" key={c.id}><b>{c.slug}</b> · {taxonomy.categories.filter(x=>x.collection_id===c.id&&x.state==='ACTIVE').map(x=>x.slug).join(', ')}</p>)}
      <p className="owner-code"><b>Types</b> · {taxonomy.types.map(x=>x.slug).join(', ')}</p>
    </details>
    <form className="owner-form" onSubmit={preview} onChange={()=>{setRows([]);setError('');}}>
      <fieldset disabled={busy}>
        <label>Spreadsheet<input type="file" name="sheet" accept=".csv,.xlsx" required/></label>
        {uploads&&<>
          <label>Optional photos or one ZIP<input type="file" multiple name="photos" accept=".jpg,.jpeg,.png,.webp,.zip"/></label>
          <p className="owner-code">Match one file per row, e.g. SLV-PYL-0001.jpg. Use a flat ZIP without folders. Maximum 4 MB each, 40 MB total.</p>
          <label>Image source<select value={source} onChange={e=>setSource(e.target.value)}>
            <option value="">Choose for this batch</option><option value="ACTUAL_PRODUCT">Actual product photos</option>
            <option value="AI_REFERENCE">AI design references</option><option value="REFERENCE_PHOTO">Reference photos</option>
          </select></label>
          <label>Permission to use these images<textarea value={note} maxLength={500} onChange={e=>setNote(e.target.value)}/></label>
        </>}
        <button className="btn btn-secondary" disabled={busy}>Preview matches</button>
      </fieldset>
    </form>
    {error&&<p className="owner-error" role="alert">{error}</p>}
    {rows.length>0&&<>
      <div className="owner-table-wrap"><table className="owner-table"><thead><tr><th>Design</th><th>Classification</th><th>Photo</th><th>Status</th></tr></thead>
        <tbody>{rows.map((r,i)=><tr key={i}><td>{r.input.design_code} · {r.input.name}<br/>{r.input.description}</td><td>{r.classification}</td>
          <td>{r.file?.name??'Add later'}</td><td>{r.problems.join(' · ')||r.message||'Ready'}
          {r.draft&&<> <a className="owner-link" href={'/admin/products/'+r.draft.id}>Review draft</a></>}</td></tr>)}</tbody></table></div>
      <p role="status" className="owner-code">{remaining} unfinished. Image content is checked on upload. Nothing is published automatically.</p>
      {remaining>0&&<button className="btn btn-primary" disabled={busy||rows.some(r=>!!r.problems.length)} onClick={create}>{busy?'Saving…':rows.some(r=>r.message)?'Retry unfinished rows':'Create private drafts'}</button>}
    </>}
  </details>;
}
