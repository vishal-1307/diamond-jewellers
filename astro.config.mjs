// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import clerk from '@clerk/astro';
import tailwindcss from '@tailwindcss/vite';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {writeFile} from 'node:fs/promises';
import {demoEnabled,validateDemo} from './scripts/demo-guard.mjs';
const localDemo=demoEnabled();
const clerkEnabled=!localDemo&&!!process.env.PUBLIC_CLERK_PUBLISHABLE_KEY&&!!process.env.CLERK_SECRET_KEY&&process.env.CLERK_INVITE_ONLY_CONFIRMED==='1';
const catalogue=localDemo?validateDemo(JSON.parse(readFileSync(new URL('./demo/catalogue.json',import.meta.url),'utf8'))):[];
/** @type {import('vite').Plugin} */
const cataloguePlugin={name:'isolated-local-catalogue',resolveId(id){if(id==='virtual:catalogue')return '\0diamond-catalogue';},load(id){if(id==='\0diamond-catalogue')return `export const isDemo=${JSON.stringify(localDemo)}; export default ${JSON.stringify(catalogue)};`;}};

// `site` drives canonical URLs, sitemap.xml, and absolute OG image paths.
// Keep in sync with src/config/site.ts. `trailingSlash: 'never'` + `format: 'file'`
// match vercel.json (cleanUrls, trailingSlash:false) so canonicals never redirect.
export default defineConfig({
  outDir: localDemo?'./dist-demo':'./dist',
  adapter: localDemo?undefined:vercel({webAnalytics:{enabled:false}}),
  site: 'https://diamondjewellers.shop',
  devToolbar:{enabled:false},
  trailingSlash: 'never',
  integrations: [{name:'public-catalogue-rendering',hooks:{'astro:route:setup':({route})=>{const live=['src/pages/collections.astro','src/pages/collections/[slug].astro','src/pages/product/[id].astro','src/pages/api/catalogue/[...path].ts','src/pages/sitemap-products.xml.ts','src/pages/admin/[...path].astro','src/pages/api/admin/[...path].ts'];if(live.includes(route.component.replaceAll('\\','/')))route.prerender=localDemo;}}},...(clerkEnabled?[clerk({signInUrl:'/admin/login',signUpUrl:'/admin/unavailable',telemetry:{disabled:true}})]:[]),react(), ...(!localDemo?[sitemap({customSitemaps:process.env.CATALOGUE_API_BASE_URL?['https://diamondjewellers.shop/sitemap-products.xml']:[],customPages:['gold','silver','devotional','coins-gifts'].map(slug=>'https://diamondjewellers.shop/collections/'+slug), filter: (page) => !/\/(saved|404|showroom)$/.test(page)&&!page.includes('/admin') })]:[]), {name:'static-catalogue-output',hooks:{'astro:build:done':async({dir})=>{await writeFile(new URL('products.json',dir),JSON.stringify(catalogue));if(localDemo)await writeFile(new URL('robots.txt',dir),'User-agent: *\nDisallow: /\n');}}}],
  vite: {
    define:{'import.meta.env.PUBLIC_PROTECTED_PREVIEW':JSON.stringify(process.env.VERCEL_ENV==='preview'?'1':'0'),'import.meta.env.PUBLIC_LIVE_CATALOGUE':JSON.stringify(process.env.CATALOGUE_API_BASE_URL?'1':'0')},
    resolve:{alias:{'@diamond-owner-sign-in':fileURLToPath(new URL(clerkEnabled?'./src/components/admin/ClerkSignIn.astro':'./src/components/admin/SignInUnavailable.astro',import.meta.url))}},
    plugins: [tailwindcss(),cataloguePlugin],
  },
  build: {
    format: 'file',
    inlineStylesheets: 'auto',
  },
});
