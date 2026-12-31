// The public catalogue is empty until designs receive owner review.
import data,{isDemo} from 'virtual:catalogue';
export {isDemo};
import type {PublicCard} from './catalogue-contract';
export interface Product {
  publicCard?:PublicCard; id: string; name: string; category: string; type: string; image: string;
  images?: string[]; description: string; isNew: boolean; isBestSeller?: boolean;
  code:string; alt:string; featured:boolean; demo:boolean; publicationStatus:string;
}
export const CATEGORIES = ['Gold', 'Silver', 'Devotional', 'Coins & Gifts'] as const;
export const COLLECTIONS = [
  { value: 'Gold', label: 'Gold Jewellery' },
  { value: 'Silver', label: 'Silver Collection' },
  { value: 'Devotional', label: 'Devotional Collection' },
  { value: 'Coins & Gifts', label: 'Coins & Gifts' },
] as const;
export const CATALOGUE_DISCLAIMER = 'Our catalogue showcases design references. Please contact us to confirm product availability and final specifications.';
export const DEMO_DISCLAIMER = 'Illustrative design references. Please contact us to confirm availability and final specifications.';
export const products: Product[] = data as Product[];
export const TYPES = [...new Set(products.map((p) => p.type))].sort();
export const getById = (id: string) => products.find((p) => p.id === id);
export const imagesFor = (p: Product) => [...new Set([p.image, ...(p.images ?? [])])];
export const similarTo = (p: Product, n = 4) => products.filter((x) => x.id !== p.id && x.category === p.category).slice(0, n);
