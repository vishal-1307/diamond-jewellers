/// <reference types="astro/client" />
declare module '@diamond-owner-sign-in' {
 const component: import('astro/runtime/server/index.js').AstroComponentFactory;
 export default component;
}
declare module 'virtual:catalogue' {
 const data: unknown[];
 export default data;
 export const isDemo:boolean;
}
