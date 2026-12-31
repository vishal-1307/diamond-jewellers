export const campaign = [
  {
    image: '/images/floral-haar.webp', first: 'Jewellery for', last: 'generations.',
    alt: 'Gold necklace with floral links and a filigree pendant',
    label: 'Explore designs', href: '/designs'
  },
  {
    image: '/images/payal.webp', first: 'The chime of', last: 'silver payal.',
    alt: 'Silver payal with clusters of ghungroo worn at the ankle',
    label: 'Explore payal', href: '/designs?filter=Payal'
  },
  {
    image: '/images/kadas.webp', first: 'A pair of', last: 'gold kadas.',
    alt: 'Two Rajasthani gold kadas with cutwork and seed pearls on the wrist',
    label: 'Explore bangles', href: '/designs?filter=Bangles'
  },
  {
    image: '/images/gold-jhumka.webp', first: 'Floral gold', last: 'jhumkas.',
    alt: 'Gold jhumka with a flower stud, engraved dome and gold bead fringe',
    label: 'Explore earrings', href: '/designs?filter=Earrings'
  },
] as const;

export const editorialSrcset = (slug:string) => [480,900,1536].map(w=>`/editorial/${slug}-${w}.webp ${w}w`).join(', ');
