import {designs, matchesDesign, type Design} from '../lib/designs';

export function referenceFilters(onChange:()=>void) {
  const input=document.querySelector<HTMLInputElement>('.reference-filters input')!;
  const type=document.querySelector<HTMLSelectElement>('.reference-filters [name=type]')!;
  const style=document.querySelector<HTMLSelectElement>('.reference-filters [name=style]')!;
  const tabs=[...document.querySelectorAll<HTMLButtonElement>('.reference-tabs [data-filter]')];
  const count=document.querySelector<HTMLElement>('.reference-tabs [data-total]')!;
  const mobileCount=document.querySelector<HTMLElement>('[data-mobile-total]');
  let group='All';

  function options(select:HTMLSelectElement,values:string[],label:string,requested=select.value) {
    const unique=[...new Set(values)].sort();
    select.replaceChildren(new Option(label,''),...unique.map(v=>new Option(v,v)));
    select.value=unique.includes(requested)?requested:'';
  }
  function refresh(kind=type.value,sub=style.value) {
    const rows=designs.filter(d=>group==='All'||group===d.collection);
    options(type,rows.map(d=>d.type),'All types',kind);
    options(style,rows.filter(d=>!type.value||d.type===type.value).map(d=>d.style),'All styles',sub);
    for(const tab of tabs) tab.setAttribute('aria-pressed',String(group===tab.dataset.filter));
  }
  function restore() {
    const params=new URLSearchParams(location.search);
    const old=params.get('filter')||'All';
    input.value=(params.get('q')||'').slice(0,100);
    group=tabs.some(t=>t.dataset.filter===old)?old:'All';
    // Preserve previous /designs?filter=Payal bookmarks.
    refresh(params.get('type')??(group==='All'?old:''),params.get('style')??'');
  }
  restore();
  input.oninput=onChange;
  type.onchange=()=>{refresh(type.value,'');onChange()};
  style.onchange=onChange;
  tabs.forEach(tab=>tab.onclick=()=>{
    group=tab.dataset.filter!;
    refresh('','');
    onChange();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-reset]').forEach(btn=>btn.onclick=()=>{
    input.value='';group='All';refresh('','');onChange();input.focus();
  });
  function params(){
    const p=new URLSearchParams();
    if(input.value.trim())p.set('q',input.value.trim());
    if(group!=='All')p.set('filter',group);
    if(type.value)p.set('type',type.value);
    if(style.value)p.set('style',style.value);
    return p;
  }
  function matches(d:Design){
    return (!type.value||type.value===d.type)&&(!style.value||style.value===d.style)
      &&matchesDesign(d,input.value,group);
  }
  function summary(n:number){
    count.textContent=n+(n===1?' design':' designs');
    if(mobileCount) mobileCount.textContent=count.textContent;
  }
  return {params,matches,summary,restore};
}
