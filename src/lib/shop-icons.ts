// Each stroke is drawn on the same 24 unit grid.
export const paths = {
  search: '<circle cx="10.5" cy="10.5" r="7.7"/><path d="m16.3 16.3 5 5"/>',
  heart: '<path d="M12 21C8.5 18.2 2 13.5 2 8.2a5.45 5.45 0 0 1 10-3 5.45 5.45 0 0 1 10 3C22 13.5 15.5 18.2 12 21Z"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  phone: '<path d="m7.5 3 2 4.9c.4.9-.4 1.5-2 2.6 1.4 2.6 3.2 4.4 6 5.9l1.7-1.9c.3-.4.9-.4 1.3-.3l4.3 2c1.6.7.2 3.7-1.2 4.6-1.6 1.1-4.7.6-6.8-.6A22 22 0 0 1 3 10.5C1.5 7.5 1.7 4 4 2.9 5 2.3 7 1.8 7.5 3Z"/>',
  whatsapp: '<path d="M4 17.1a9.5 9.5 0 1 1 3.1 3.1L2.4 21.5Z"/><path stroke="none" fill="currentColor" d="M9.3 6.7c-.4-.4-1.3-.3-1.7.1-.8.7-1.4 2-.9 3.4.9 2.8 4.2 6.5 7.6 7 1.5.2 3.3-.9 3.4-2.4 0-.5-2.6-1.9-3.1-1.7l-1.2 1.4c-1.5-.5-3.4-2.2-4-3.6l1-1.4c.1-.5-.8-2.4-1.1-2.8Z"/>',
  arrow: '<path d="M2 12h19m-6-6 6 6-6 6"/>',
  next: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  prev: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  diagonal: '<path d="M5 19 19 5H7m12 0v12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  menu: '<path d="M2 6h20M2 12h20M2 18h15"/>',
  share: '<path d="M5 10v11h14V10M12 14V2m-5 5 5-5 5 5"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6"/>',
  qr: '<path d="M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h3v3h4v4h-4m-3-2v2m7-7h-.2M6 6h1v1H6Zm11 0h1v1h-1ZM6 17h1v1H6Z"/>',
  book: '<path d="M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1ZM12 6v15"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2.5"/>',
  mail: '<rect x="2" y="4.5" width="20" height="15" rx="2"/><path d="m2 6 10 7L22 6"/>'
} as const;
