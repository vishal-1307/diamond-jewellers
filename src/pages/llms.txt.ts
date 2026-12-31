import type {APIRoute} from 'astro';
import {site} from '../config/site';
import {isDemo} from '../lib/products';

export const GET:APIRoute=()=>{
  if(import.meta.env.PUBLIC_DESIGN_REVIEW==='1')return new Response('Design preview only. The gallery contains AI illustrations and does not list shop inventory.',{headers:{'Content-Type':'text/plain; charset=utf-8'}});
  if(isDemo)return new Response('Local preview only.',{headers:{'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex'}});
  const links=[
    ['Shop details and directions','/contact'],
    ['Design gallery','/designs'],
    ['Gold jewellery','/collections/gold'],
    ['Silver jewellery','/collections/silver'],
    ['Devotional pieces','/collections/devotional'],
    ['Coins and gifts','/collections/coins-gifts'],
    ['Custom design enquiries','/custom'],
    ['Common questions','/faq'],
    ['Image and availability policy','/catalogue-disclaimer']
  ];
  return new Response([
    '# '+site.name+' in '+site.address.locality,
    '',
    '> Family jewellery shop in '+site.address.line2+', established in '+site.foundedYear+'.',
    '',
    'Visit '+site.address.line1+', '+site.address.line2+'.',
    site.hours.display+'. Call '+site.phoneDisplay+' or enquire on WhatsApp at '+site.phone2Display+'.',
    '',
    'The gallery contains labelled AI illustrations. These references do not establish stock, price, purity or weight. Confirm details with the shop using the design code. The website accepts enquiries only.',
    '',
    '## Shop pages',
    '',
    ...links.map(([name,path])=>'- ['+name+']('+site.url+path+')'),
    ''
  ].join('\n'),{headers:{'Content-Type':'text/plain; charset=utf-8'}});
};
