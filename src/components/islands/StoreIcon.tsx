import {paths} from '../../lib/shop-icons';

export default function StoreIcon({name,size=21}:{name:keyof typeof paths;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" stroke="currentColor"
    strokeWidth="1.55" fill="none" strokeLinecap="round" strokeLinejoin="round"
    dangerouslySetInnerHTML={{__html:paths[name]}}/>;
}
