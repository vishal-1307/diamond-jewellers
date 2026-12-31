// An isolated static design review. No owner routes, inventory API or credentials.
import { defineConfig } from 'astro/config';
import { readFile, writeFile } from 'node:fs/promises';
import sitemap from '@astrojs/sitemap';
import base from './astro.config.mjs';
import {checkReview} from './scripts/review-output.mjs';

if (['DJ_LOCAL_DEMO','CATALOGUE_API_BASE_URL','CLERK_SECRET_KEY','PUBLIC_CLERK_PUBLISHABLE_KEY','CATALOGUE_TEST_MEDIA_ORIGIN'].some(k=>process.env[k])) {
  throw new Error('Build the static review without a catalogue, demo or authentication environment.');
}

const site = 'https://diamond-jewellers.vercel.app';
export default defineConfig({
  ...base,
  site,
  outDir: './dist-review/',
  adapter: undefined,
  integrations: [
    ...base.integrations.filter(plugin=>plugin.name==='@astrojs/react'),
    sitemap({filter:page=>!/(?:\/saved|\/showroom|\/404)\/?$/.test(page)}),
    {name:'design-review', hooks:{'astro:build:done':async ({dir})=>{
      await checkReview(dir,site);
      const robots = new URL('robots.txt',dir);
      await writeFile(robots,(await readFile(robots,'utf8')).replace(base.site,site));
    }}}
  ],
  vite: {
    ...base.vite,
    define: {...base.vite.define,'import.meta.env.PUBLIC_DESIGN_REVIEW':JSON.stringify('1')}
  }
});
