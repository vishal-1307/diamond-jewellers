// Resolve a clean image slug to optimized WebP assets produced by
// scripts/build-images.mjs. Two widths are emitted: 400 (thumb) and 800 (full).

const BASE = '/assets/opt';
const absolute=(value:string)=>value.startsWith('/designs-art/')||/^https?:\/\//.test(value);

export const imgThumb = (slug: string) => absolute(slug)?slug:`${BASE}/${slug}-400.webp`;
export const imgFull = (slug: string) => absolute(slug)?slug:`${BASE}/${slug}-800.webp`;
export const imgSrcset = (slug: string) =>
  absolute(slug)?'':`${imgThumb(slug)} 400w, ${imgFull(slug)} 800w`;

// Default `sizes` for a 2-col mobile / 3-4-col desktop grid.
export const cardSizes = '(min-width: 1480px) 310px, (min-width: 1024px) 21vw, (min-width: 768px) 28vw, 44vw';

// Hero images get an extra 1600px tier for full-bleed desktop.
// Lightbox zoom tier (up to 1000px, capped at the source resolution).
export const imgZoom = (slug: string) => absolute(slug)?slug:`${BASE}/${slug}-1000.webp`;

export const imgHero = (slug: string) => `${BASE}/${slug}-1600.webp`;
