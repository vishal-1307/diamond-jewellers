import {site} from '../config/site';
import {designs,designImage,designPath,matchesDesign} from '../lib/designs';
import {isDemo,products} from '../lib/products';
import {publicGet} from '../lib/public-catalogue';
import {asProduct,type PublicCard} from '../lib/catalogue-contract';
import {imgThumb} from '../lib/img';
import {openPanel} from './shop-dialogs';

const search = document.querySelector<HTMLDialogElement>('#search')!;
const finder = search.querySelector('form')!;
const input = finder.querySelector('input')!;
const results = search.querySelector<HTMLElement>('.results')!;
const template = search.querySelector<HTMLTemplateElement>('#match')!;
let request: AbortController | undefined;
let delay: number | undefined;
let answering = false;

function addLink(text: string, url: string) {
  const link = document.createElement('a');
  link.className = 'line';
  link.textContent = text + ' →';
  link.href = url;
  results.append(link);
}

function answer(text: string, label: string, href: string) {
  answering = true;
  const p = document.createElement('p');
  p.textContent = text;
  results.append(p);
  addLink(label, href);
}

function match(name: string, caption: string, url: string, image: string) {
  const row = template.content.firstElementChild!.cloneNode(true) as HTMLAnchorElement;
  row.href = url;
  row.querySelector('img')!.src = image;
  row.querySelector('span')!.textContent = name;
  row.querySelector('p')!.textContent = caption;
  results.append(row);
}

function noMatch() {
  answer('No matching designs. Try another name or describe your idea to the shop.', 'Custom enquiry','/custom');
}

function suggest() {
  clearTimeout(delay);
  request?.abort();
  results.replaceChildren();
  answering = false;
  const q = input.value.trim();
  if (!q) return;
  if (/hours|time|sunday|khul|band kab|open|close|samay|कब|खुल/i.test(q))
    return answer('We’re open daily from 8 am to 8 pm, including Sundays.','Plan your visit','/contact');
  if (/directions|address|where|map|location|kaha|पता|कहाँ/i.test(q))
    return answer(site.address.line1+', '+site.address.line2+'.','Get directions',site.address.directionsUrl);
  if (/price|purity|rate|available|stock|weight|kitne|daam|dam |karat|hallmark|bhav|दाम|भाव/i.test(q))
    return answer('Ask the shop to confirm today’s price, metal, weight and availability. Include a design code or a photograph.','Prepare an enquiry','/custom');
  if (/call|contact|number|phone|whatsapp/i.test(q))
    return answer('Call '+site.phoneDisplay+' or send a design code on WhatsApp.','Contact us','/contact');

  const found = designs.filter(d => matchesDesign(d,q));
  const query = '?q='+encodeURIComponent(q);
  finder.action = '/designs';
  if (isDemo) {
    const filtered = products.filter(p => [p.code,p.id,p.name,p.type,p.category].join(' ').toLowerCase().includes(q.toLowerCase()));
    filtered.slice(0,4).forEach(p => match(p.name,p.code,'/product/'+p.id,imgThumb(p.image)));
    finder.action = '/collections';
    if (filtered.length) addLink('See matching designs','/collections'+query);
    else noMatch();
    return;
  }
  found.slice(0,4).forEach(d => match(d.name,d.code+' · AI illustration',designPath(d),designImage(d,320)));
  if (found.length) addLink('See '+found.length+' matching design'+(found.length===1?'':'s'),'/designs'+query);
  if (import.meta.env.PUBLIC_LIVE_CATALOGUE !== '1') {
    if (!found.length) noMatch();
    return;
  }
  if (!found.length) finder.action = '/collections';
  const controller = new AbortController();
  request = controller;
  delay = window.setTimeout(async () => {
    try {
      const {data} = await publicGet('products',new URLSearchParams({q,limit:'8'}),controller.signal);
      if (controller.signal.aborted) return;
      for (const card of (data as PublicCard[]).slice(0,4)) {
        const p = asProduct(card);
        match(p.name, p.code+' · '+card.primary_image.label, '/product/'+encodeURIComponent(p.id), p.image);
      }
      if (data.length) addLink('Browse shop results','/collections'+query+'#catalogue');
      else if (!found.length) noMatch();
    } catch {
      if (!controller.signal.aborted) addLink('Retry shop catalogue search','/collections'+query+'#catalogue');
    }
  },220);
}

finder.onsubmit = event => {
  if (answering || !input.value.trim()) {
    event.preventDefault();
    results.querySelector('a')?.focus();
  }
};
input.oninput = suggest;
search.querySelectorAll<HTMLButtonElement>('.prompts button').forEach(button => {
  button.onclick = () => { input.value = button.textContent ?? ''; suggest(); };
});
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.isComposing) return;
  if (document.querySelector('dialog[open]') || (event.target as Element).closest('input,textarea,select,[contenteditable]')) return;
  event.preventDefault();
  openPanel('search');
});
window.addEventListener('open-search', () => openPanel('search'));
