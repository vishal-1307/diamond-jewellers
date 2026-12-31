import {useEffect,useState,type SubmitEvent} from 'react';
import {prepareEnquiry} from '../../lib/enquiry';
import {reviewEnquiry} from '../../scripts/shop-dialogs';
import {generalEnquiry} from '../../lib/waLink';
import Icon from './StoreIcon';

export default function EnquiryForm({variant='contact'}:{variant?:'contact'|'custom'}) {
  const preview=import.meta.env.PUBLIC_DESIGN_REVIEW === '1';
  const custom=variant==='custom';
  const [ready,setReady]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>setReady(true),[]);
  function review(event:SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    const fields=new FormData(form);
    const field=(key:string)=>String(fields.get(key)??'');
    const result=prepareEnquiry({
      name:field('customer'), phone:field('phone'), jewelleryType:field('kind'), message:field('message')
    },variant);
    if(result.error) {
      setError(result.error);
      form.querySelector<HTMLElement>('[name="'+(result.field??'message')+'"]')?.focus();
    } else if(result.text) {
      setError('');
      reviewEnquiry(result.text);
    }
  }

  return <form id={preview?'preview':undefined} className="enquiry" method="post" onSubmit={review} onInput={()=>setError('')}>
    <h2>{custom?'Tell us your idea':'Ask the shop'}</h2>
    <label>{custom?'What do you have in mind?':'Your message'}
      <textarea name="message" maxLength={2000} required rows={4} placeholder={custom?'A pair of gold jhumkas for a wedding…':'I’d like to ask about…'}/>
    </label>
    <p className="small">{preview?'Try a sample message. Skip any personal details.':'You can attach a reference photograph in WhatsApp.'}</p>
    {custom&&<label>Jewellery type <small>(optional)</small>
      <select name="kind"><option value="">Select a type</option>
        {['Payal','Mangalsutra','Necklace','Earrings','Bangles','Ring','Pendant','Other'].map(k=><option key={k}>{k}</option>)}
      </select>
    </label>}
    <div className="pair">
      <label>Your name <small>(optional)</small><input name="customer" type="text" maxLength={80} autoComplete="name"/></label>
      <label>Callback number <small>(optional)</small><input type="tel" name="phone" maxLength={30} autoComplete="tel"/></label>
    </div>
    {error&&<p role="alert">{error}</p>}
    <noscript><p>Enable JavaScript for message preview or <a href={generalEnquiry()}>contact us on WhatsApp</a>.</p></noscript>
    <button className="btn" type="submit" disabled={!ready}>Review enquiry <Icon name="arrow"/></button>
    <p className="small">{preview?'Your message stays in this browser.':'Review first, then send in WhatsApp.'}<br/><a href="/privacy">Privacy policy</a> · <a href="/terms">Terms of use</a></p>
  </form>;
}
