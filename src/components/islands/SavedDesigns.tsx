import { useEffect, useState,useRef } from 'react';
import { getSaved, restoreSaved, removeSaved, savedStorageAvailable, type SavedItem } from '../../lib/saved';
import {designImage,findIdea,ideaProduct,productPath} from '../../lib/designs';
import { imgThumb } from '../../lib/img';
import {reviewEnquiry} from '../../scripts/shop-dialogs';
import Icon from './StoreIcon';
import {isDemo,type Product} from '../../lib/products';
import {publicGet} from '../../lib/public-catalogue';
import {asProduct,CatalogueFailure} from '../../lib/catalogue-contract';
export default function SavedDesigns() {
  const [items, setItems] = useState<SavedItem[]>([]);
  const cache=useRef(new Map<string,Product|null>());
  const [checked,setChecked]=useState<string[]>([]);const [attempt,setAttempt]=useState(0);const [visible,setVisible]=useState(16);const [checking,setChecking]=useState(false);
  const [published, setPublished] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  useEffect(() => {
    const refresh = () => { setItems(getSaved()); setStorageFailed(!savedStorageAvailable()); };
    refresh(); setReady(true); document.getElementById('saved-skeleton')?.remove();
    const resume = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      cache.current.clear();
      setChecked([]);
      setPublished([]);
      refresh();
    };
    window.addEventListener('pageshow', resume);
    window.addEventListener('cart-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {window.removeEventListener('pageshow', resume);window.removeEventListener('cart-changed', refresh);window.removeEventListener('storage', refresh);};
  }, []);
  useEffect(()=>{
    const controller=new AbortController();setLookupFailed(false);setChecking(true);
    async function check(){
      const ideas=items.flatMap(i=>{const d=findIdea(i.id);return d?[ideaProduct(d)]:[]});
      for(const idea of ideas)cache.current.set(idea.id,idea);
      if(isDemo){try{const res=await fetch('/products.json',{cache:'no-store',signal:controller.signal});if(!res.ok)throw Error();const data=await res.json();if(!Array.isArray(data))throw Error();setPublished([...data,...ideas]);setChecked(items.map(i=>i.id));}catch{if(!controller.signal.aborted)setLookupFailed(true);}finally{if(!controller.signal.aborted)setChecking(false);}return;}
      if(import.meta.env.PUBLIC_LIVE_CATALOGUE!=='1'){
        setPublished(ideas);setChecked(items.map(i=>i.id));setChecking(false);return;
      }
      const shown=items.slice(0,visible),todo=shown.filter(i=>!cache.current.has(i.id));let cursor=0;
      await Promise.all(Array.from({length:Math.min(2,todo.length)},async()=>{while(cursor<todo.length&&!controller.signal.aborted){const item=todo[cursor++];try{const result=await publicGet('products/'+encodeURIComponent(item.id),undefined,controller.signal);cache.current.set(item.id,asProduct(result.data));}catch(e){if(e instanceof CatalogueFailure&&e.status===404){cache.current.set(item.id,null);}else if(!controller.signal.aborted)setLookupFailed(true);}}}));
      if(!controller.signal.aborted){setPublished(shown.map(i=>cache.current.get(i.id)).filter((p):p is Product=>!!p));setChecked(shown.filter(i=>cache.current.has(i.id)).map(i=>i.id));setChecking(false);}
    }
    void check();return()=>controller.abort();
  },[items,attempt,visible]);
  const [removed,setRemoved]=useState<{item:SavedItem;index:number}|null>(null);
  const [chosen,choose]=useState<string[]>([]);
  useEffect(()=>{if(removed){const t=setTimeout(()=>setRemoved(null),12000);return()=>clearTimeout(t);}},[removed]);
  useEffect(()=>{choose(ids=>ids.filter(id=>items.some(i=>i.id===id)));},[items]);
  if (!ready) return null;
  const available = published.filter((p) => items.some((item) => item.id === p.id));
  const selected=available.filter(p=>chosen.includes(p.id));
  const message=['Hello Diamond Jewellers, could we discuss these designs?',...(selected.length?selected:available).map(p=>p.name+' ('+p.code+') · '+(p.publicCard?.primary_image.label??(findIdea(p.id)?'AI design reference':'Illustrative demonstration reference'))+' '+location.origin+productPath(p)),'Please confirm availability and final specifications.'].join('\n');
  return <div>
    {removed&&<div className="saved-alert" role="status">Removed from your shortlist. <button type="button" className="text-link" onClick={()=>{if(!restoreSaved(removed.item,removed.index))setStorageFailed(true);setRemoved(null);}}>Undo</button></div>}
    {storageFailed && <p role="alert" className="saved-alert">Saved designs are unavailable in this browser. You can still browse collections and contact the shop.</p>}
    {lookupFailed && <p role="alert" className="saved-alert">We could not check the current catalogue. Your saved references are still on this device. Please retry. <button className="text-link" onClick={()=>{cache.current.clear();setAttempt(n=>n+1);}}>Retry lookup</button></p>}
    {items.length===0 ? <div className="empty">
      <Icon name="heart" size={38}/><h2>Your shortlist is empty</h2>
      <p>Tap the heart on a design to save it here.</p>
      <a href="/designs" className="btn">Explore designs <Icon name="arrow"/></a>
    </div> : <>
      <div className="designs">{items.slice(0,visible).map((item,index)=>{
        const p=published.find(p=>p.id===item.id);
        const idea=findIdea(item.id);
        return <article className="tile" key={item.id}>
          {p ? <>
            <a href={productPath(p)}>
              <div className="art">
                <img src={idea?designImage(idea):p.publicCard?p.image:imgThumb(p.image)} width={600} height={600}
                  loading="lazy" alt={p.alt} onError={e=>{e.currentTarget.hidden=true;}}/>
              </div>
              <h3>{p.name}</h3><p>{p.category} <i></i> {p.code}</p>
            </a>
            {items.length>1&&<label className="pick-design">
              <input type="checkbox" checked={chosen.includes(p.id)} disabled={selected.length>=3&&!chosen.includes(p.id)}
                onChange={e=>choose(e.target.checked?[...chosen,p.id]:chosen.filter(id=>id!==p.id))}/>
              Compare (up to 3)
            </label>}
          </> : <p className="saved-unavailable">{checked.includes(item.id)?'Previously saved design unavailable':checking?'Checking this saved reference…':'Could not check this saved reference'}</p>}
          <button type="button" className="save icon" aria-pressed="true" aria-label={'Remove '+(p?.name??'design '+(index+1))+' from saved designs'}
            onClick={()=>{if(!removeSaved(item.id))setStorageFailed(true);else setRemoved({item,index});}}>
            <Icon name="heart" size={20}/>
          </button>
        </article>;
      })}</div>
      {items.length>visible&&<button className="btn" onClick={()=>setVisible(n=>n+16)}>Check next saved references</button>}
      {selected.length>0&&<section className="compare-designs">
        <h2>Your selection</h2>
        <div>{selected.map(p=><article key={p.id}><a href={productPath(p)}><img src={p.publicCard ? p.image : imgThumb(p.image)} alt={p.alt} onError={e=>{e.currentTarget.hidden=true;e.currentTarget.nextElementSibling?.removeAttribute('hidden');}}/><span hidden>Image unavailable · </span>{p.name}</a><p>{p.type}</p><p>{p.publicCard?.primary_image.label??'Illustrative reference'}</p></article>)}</div>
      </section>}
      {available.length>0&&<button className="btn whatsapp" data-enquire-saved="" onClick={()=>reviewEnquiry(message)}>
        <Icon name="whatsapp"/> {selected.length?'Enquire about selection':items.length>available.length?'Enquire about these '+available.length+' designs':'Enquire about saved designs'}
      </button>}
    </>}
  </div>;
}
