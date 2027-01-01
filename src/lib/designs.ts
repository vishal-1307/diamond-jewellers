import data from '../config/designs.json';
import type {Product} from './products';

export const designs = data;
export type Design = (typeof data)[number];
export const designImage = (d:Design, width:220|320|600|960=600) => '/designs-art/'+d.slug+'-'+(width===960&&d.sheet?600:width)+'.webp';
export const designPath = (d:Design) => '/designs/'+d.slug;
export const designId = (d:Design) => 'idea-'+d.slug;
export const findIdea = (id:string) => designs.find(d=>designId(d)===id);
export const ideaNote = 'AI illustrations for design inspiration. Ask the shop about availability, materials and final details.';
export function ideaProduct(d:Design):Product {
  return {id:designId(d),name:d.name,category:d.collection,type:d.type,image:designImage(d,320),
    description:d.description,alt:d.name+' · AI illustration',isNew:false,featured:false,
    code:d.code,demo:false,publicationStatus:'ILLUSTRATION'};
}
export function productPath(p:Product) {
  const d=findIdea(p.id);
  return d?designPath(d):'/product/'+encodeURIComponent(p.id);
}
const vocabulary:Record<string,string> = {
  'Maang tikka':'maang mang tikka tika teeka maangtikka forehead bridal माथा मांग माँग टीका',
  Bichhiya:'bichiya bichia bichhia bichua bichiyaa toe rings pair chandi pairon ki बिछिया बिछुआ',
  Payal:'payals payel pajeb paayal anklets ankle chains pajeb chandi पायल पाजेब',
  Chains:'fine thin neck chains patli patle patla chain gale mein pehenne wali ki chandi gents ladies neckpiece चैन चेन पतली गले',
  Rings:'anguthi angoothi anguthiyaan anguti anduthi anguthiyan finger rings अंगूठी',
  Earrings:'earrings jhumki jhumke tops कान झुमके', Bangles:'kangan churi chudi bangles कंगन चूड़ी',
  Mangalsutra:'mangalsutar mangal sutra मंगलसूत्र', Necklaces:'haar har necklaces mala हार माला',
  Devotional:'puja pooja poojan bhakti पूजा', Gifts:'coins gifts sikka shagun wedding गिफ्ट सिक्का'
};
export const designTypes=Array.from(new Set(designs.map(d=>d.type)));
export function matchesDesign(d:Design,query:string,filter='All'){
  if(filter!=='All' && filter!==d.type && filter!==d.collection)return false;
  const normalized=query.normalize('NFC').toLowerCase().trim();
  const asCode=normalized.replace(/[\s_-]+/g,'');
  if(/^[a-z]{2,5}\d+$/.test(asCode)) return d.code.toLowerCase().replace('-','')===asCode;
  if(/\b(?:toe\s*rings?|bichhiya|bichiya)\b|बिछिया/u.test(normalized)){
    if(d.type!=='Bichhiya')return false;
  }else if(/\b(?:rings?|anguthi|anguthiyan|anduthi)\b|अंगूठी/u.test(normalized)&&d.type!=='Rings')return false;
  if(/\bchains?\b|चेन|चैन/u.test(normalized)&&!/(payal|ankle|pajeb|पायल)/u.test(normalized)&&d.type!=='Chains')return false;
  const words=[d.name,d.code,d.code.replace('-',''),d.slug,d.collection,d.type,d.style,d.description,d.tags,vocabulary[d.type],
    d.collection==='Silver'?'chandi chaandi चांदी चाँदी':d.collection==='Gold'?'sona sone सोना सोने':''].join(' ').normalize('NFC').toLowerCase();
  return normalized.replace(/toe\s*rings?/g,'bichhiya').split(/[\s,]+/u).filter(term=>!['ki','ka','ke','design','designs','dikhaiye','dikhao','wali','aur','show','please','me','some','i','like','to','see','a','for','want','mujhe','chahiye','dikhana','hai','की','का','के','दिखाओ','डिजाइन'].includes(term)).every(term=>words.includes(term));
}
