// Shared navigation definitions used by Header, Footer, and BottomNav.

export const mainNav = [
  { label: 'Collections', href: '/collections' },
  { label: 'Designs', href: '/designs' },
  { label: 'Custom Jewellery', href: '/custom' },
  { label: 'Our Story', href: '/about' },
  { label: 'Visit Us', href: '/contact' },
];

// Mobile bottom-navigation bar (thumb zone). Icons are inline SVG ids.
export const bottomNav = [
  { label: 'Home', href: '/', icon: 'home' },
  { label: 'Shop', href: '/collections', icon: 'grid' },
  { label: 'Search', href: '#search', icon: 'search', action: 'search' },
  { label: 'Saved', href: '/saved', icon: 'heart' },
  { label: 'Contact', href: '/contact', icon: 'phone' },
];

export function isActive(current: string, href: string): boolean {
  if (href === '/') return current === '/' || current === '';
  return current.startsWith(href);
}
