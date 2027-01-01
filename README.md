# Diamond Jewellers

Astro 7, React and Tailwind 4 power the public site and private owner workspace for the family jewellery shop in Benipatti. Customers can compare designs and enquire by phone or WhatsApp. This site takes no payments or orders.

## Temporary design review on Vercel

As of 1 January 2027, [diamond-jewellers.vercel.app](https://diamond-jewellers.vercel.app/) serves a static design preview. It shows 328 labelled design references. It sets noindex, keeps drafts in the browser and has no owner endpoints or live inventory. The private staging project remains separate.

The linked GitHub main branch builds the public preview using Node 24 and `npm run build:review`. It generates responsive images from the source artwork, checks the approved designs and sitemap URLs, and emits a static site in `dist-review/`. Vercel reads the preview settings in `vercel.json`. Leave catalogue, Clerk and demo variables unset for this build. The ignored build step on the main Vercel project skips older sources lacking the redesigned gallery.

The full Astro and Vercel application remains available using `npm run build`. Its separate configuration is in `vercel.catalogue.json`. Use it for a dedicated catalogue deployment with the intended domain and verified settings. Choose hosting that permits business use before enabling the customer service.

## Open the site on this laptop

Double-click **Start Website.cmd** in this folder after building. The terminal prints the local URL. Keep it open while using the site and press Ctrl+C to stop. The preview binds only to 127.0.0.1.

Use Node 24 and npm for a clean setup. Run the following in this directory in PowerShell.

~~~powershell
npm.cmd ci
npm.cmd run check
npm.cmd run build
npm.cmd run preview
~~~

The local URL is <http://127.0.0.1:4322/>. To edit the site, run npm.cmd run dev -- --host 127.0.0.1 after generating the images once. The production preview uses the Vercel build and should be restarted after rebuilding. Run `npm.cmd test` after the main build. Run `npm.cmd run build:review` to verify the public preview independently. The optional local demo uses a separate, untracked set of test images. With those fixtures present, set `DJ_LOCAL_DEMO=1` only for `npm.cmd run build:demo`, then run `npm.cmd run test:demo`. Never use that variable on a host.

## At the shop

- Open /designs and try “patli chain”, “chandi ki bichhiya”, “silver payal” or a design code. Each design has an individual page, a save button and a WhatsApp message for the customer to review.
- Open /showroom to display a larger photo, move with arrows or swipes, filter designs or show the QR code. QR and share links use the public domain and need the corresponding pages live before they work on a customer's phone.
- Saved designs are local to this browser. The “Ask us” guide handles simple questions locally. Staff must confirm any price, purity, weight, availability and delivery details.
- The public allowlist in `src/config/designs.json` contains 24 original illustrations from `src/assets/lookbook` and 304 approved AI references from `src/assets/designs`. Keep private PDFs, supplier identifiers, original crops and review notes outside this repository. After approval, add a unique code, collection, type, style, search terms and slug. Use a matching square WebP of at least 960px, update the release check and run `npm run build:review`. Keep the published design codes distinct from inventory codes.
- The archived demo assets and old unverified listings are excluded from this repository. Keep public/products.json empty. Only the approved catalogue workflow may publish shop stock.

## Owner workflow

With the backend and sign-in configured, go to /admin/login. Owners can use **Designs → Import private drafts** to download a template. Replace the example row and use the displayed slugs, e.g. silver, silver-payal and payal. Choose UTF-8 CSV or one plain XLSX sheet with columns A to F and no formulas. Use up to 12 designs per batch. Optionally match each design code to one JPEG, PNG or WebP, individually or in one ZIP without folders. Each image is limited to 4 MB and a batch to 40 MB. Use one source type per batch and record the right to use the images.

Preview matches before confirming. The importer creates private drafts sequentially. Existing codes are rejected when saved. Keep the page open during retries. After interruption or refresh, check the draft list before resubmitting. An image failure can leave a saved draft or private library asset. Check image rights, design details and availability individually, then follow the review and publication steps. Sign-in and private actions stay unavailable until explicitly configured.

## Launch checklist

1. Verify the business phone numbers, WhatsApp, hours, directions, Instagram profile and domain in src/config/site.ts. Update the matching site and sitemap origins in astro.config.mjs and public/robots.txt if the domain changes.
2. For illustrated browsing alone, leave the API and Clerk variables unset. For hosted products, set up DJ-Backend separately using its README. Set CATALOGUE_API_BASE_URL at both build and runtime, and PUBLIC_CATALOGUE_MEDIA_ORIGIN at build time to the exact HTTPS API origin. See .env.example. Configure Clerk and ADMIN_SITE_ORIGIN to enable private authoring.
3. Build the main site on Vercel with Node 24. Use the configured canonical host, redirect domain aliases and check the public pages, authenticated workflow, CSP, upload, publish and unpublish with an approved staging record. Verify backups and restoration before real inventory is added.
4. Check /robots.txt, /sitemap-index.xml, /sitemap-0.xml, the product sitemap when enabled, /llms.txt and social previews. Validate structured data on the live site. Submit the sitemap index in Search Console and Bing Webmaster Tools. Keep business hours, address and website consistent with the verified Google Business Profile. Monitor indexing and Core Web Vitals. Search or AI inclusion is never guaranteed.

Run `npm.cmd run verify:launch` against the local preview on port 4322 to check sitemap coverage, internal links, social URLs, assets and signed-out admin protections. For a real hosted staging URL with a configured backend, pass `-- --origin https://your-staging-host.example --owner`. Use `--catalogue` instead of `--owner` for a public-only API. The separate `--fixture` mode expects noindex and only accepts loopback. After the domain is connected, use `-- --origin https://diamondjewellers.shop --production --owner` to check the customer-facing host. These checks never publish designs or submit forms.

The frontend and DJ-Backend are separate Git repositories. Keep keys in provider secret stores and out of version control. The migrated ZIP may contain private configuration and needs to stay outside the published project.
