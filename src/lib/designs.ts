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
  Nath:'nath nathni nathiya nathuniya nose ring rings hoop chain bridal naak ki bali baali नाक बाली नथ नथिया नथुनी',
  'Nose pins':'nose pin pins nosepin nosepins nose stud studs nosestud nosestuds nathuni keel kil naak ki keel laung long लौंग नाक की कील',
  Pendants:'pendant locket lockets latkan tabiz tabeez पेंडेंट लॉकेट ताबीज',
  'Pendant sets':'pendant set sets locket matching studs earrings पेंडेंट सेट लॉकेट',
  Bracelets:'bracelet bracelets wrist kada gents ladies kalai haath breslet कड़ा ब्रेसलेट कलाई',
  Bichhiya:'bichiya bichia bichhia bichua bichiyaa toe rings pair chandi pairon ki बिछिया बिछुआ',
  Payal:'payals payel pajeb paayal anklets ankle chains pajeb chandi पायल पाजेब',
  Chains:'neck chains chain gale mein pehenne wali ki chandi gents ladies neckpiece चैन चेन गले',
  Rings:'anguthi angoothi anguthiyaan anguti anduthi anguthiyan finger rings अंगूठी',
  Earrings:'earrings earring ear tops कान टॉप्स', Bangles:'kangan churi chudi bangles कंगन चूड़ी',
  Mangalsutra:'mangalsutar mangal sutra मंगलसूत्र', Necklaces:'haar har necklaces mala gale ka set हार माला गले हार सेट',
  Devotional:'puja pooja poojan bhakti पूजा', Gifts:'coins gifts sikka shagun wedding गिफ्ट सिक्का'
};
export const designTypes=Array.from(new Set(designs.map(d=>d.type)));
export function matchesDesign(d:Design,query:string,filter='All'){
  if(filter!=='All' && filter!==d.type && filter!==d.collection)return false;
  const normalized=query.normalize('NFC').toLowerCase().trim();
  // A gold-toned design from the silver collection should stay under Silver.
  if(/\b(?:gold|sona|sone)\b|सोना|सोने/u.test(normalized)&&d.collection==='Silver')return false;
  if(/\b(?:silver|chaandi|chandi)\b|चांदी|चाँदी/u.test(normalized)&&d.collection==='Gold')return false;
  const asCode=normalized.replace(/[\s_-]+/g,'');
  if(/^[a-z]{2,5}\d+$/.test(asCode)) return d.code.toLowerCase().replace('-','')===asCode;
  const earHoop=/(?:\bba?alis?\b|बाली|बालियां)/u.test(normalized);
  if(earHoop && !/\b(?:nose|naak|nath|nathni|nathiya)\b|नाक|नथ/u.test(normalized) && d.type!=='Earrings')return false;
  if(/\b(?:nose\s*rings?|nath|nathni|nathiya)\b|नथ(?:िया)?(?:\s|$)/u.test(normalized)){
    if(d.type!=='Nath')return false;
  }else if(/\b(?:nose\s*(?:pins?|studs?)|naak ki keel)\b|नाक की कील/u.test(normalized)){
    if(d.type!=='Nose pins')return false;
  }else if(/\b(?:toe\s*rings?|bichhiya|bichiya)\b|बिछिया/u.test(normalized)){
    if(d.type!=='Bichhiya')return false;
  }else if(/\b(?:rings?|anguthi|anguthiyan|anduthi)\b|अंगूठी/u.test(normalized)&&d.type!=='Rings')return false;
  if(/\bchains?\b|चेन|चैन/u.test(normalized)&&!/(payal|ankle|pajeb|पायल|bracelet|ब्रेसलेट|nath|नथ|nose\s*ring|pendant|locket)/u.test(normalized)&&d.type!=='Chains')return false;
  if(/^(?:(?:gold|sona|sone) )?(?:pendants|lockets)$/.test(normalized)&&d.type!=='Pendants')return false;
  const linkedBracelet=d.type==='Bracelets' && (d.style==='Link bracelet'||/\b(?:chain|links)\b/i.test(d.description+' '+d.tags));
  const fineChain=d.type==='Chains'&&/\b(?:patli|slim|thin|fine)\b/i.test(d.name+' '+d.description+' '+d.tags);
  const words=[linkedBracelet?'chain chains link links चेन चैन':'',fineChain?'fine thin patli patle patla पतली पतला':'',d.name,d.code,d.code.replace('-',''),d.slug,d.collection,d.type,d.style,d.description,d.tags,vocabulary[d.type],
    d.collection==='Silver'?'chandi chaandi चांदी चाँदी':d.collection==='Gold'?'sona sone सोना सोने':''].join(' ').normalize('NFC').toLowerCase();
  return normalized.replace(/thushi|thusi|thusee|ठुशी/g,'thushi').replace(/nose\s*rings?/g,'nath').replace(/toe\s*rings?/g,'bichhiya').split(/[\s,]+/u).filter(term=>!['ki','ka','ke','design','designs','dikhaiye','dikhao','wali','aur','show','please','me','some','i','like','to','see','a','for','want','mujhe','chahiye','dikhana','hai','की','का','के','दिखाओ','डिजाइन'].includes(term)).every(term=>words.includes(term));
}
