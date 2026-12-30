import {readFileSync} from 'node:fs';
import {redirects} from './src/lib/partner-url.mjs';
import { loadFeatures } from './scripts/features.mjs';
const { inquiriesOpen, partners, settings, ga4Id } = loadFeatures();
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://explorechinatrip.com',
  trailingSlash: 'always',
  output: 'static',
  i18n: { defaultLocale: 'en', locales: ['en'], routing: { prefixDefaultLocale: false } },
  adapter: cloudflare({
    platformProxy: {
      enabled: process.env.ECT_FRONTEND_PREVIEW !== '1',
    },
    imageService: 'compile',
    workerEntryPoint: { path: './src/worker.ts' },
  }),
  integrations: [
    mdx(),
    react(),
    sitemap({
      filter: (page) => !page.includes('/api/') && !page.includes('?') && (inquiriesOpen || !page.endsWith('/plan-your-trip/')),
    }),
  ],
  vite: {
    define: { __GA4_ID__: JSON.stringify(ga4Id), __INQUIRIES_OPEN__: JSON.stringify(inquiriesOpen), __PARTNERS__: JSON.stringify(partners) },
    // Astro's content sync also prebundles dependencies during a production build.
    // Never overwrite the dev server's live React JSX runtime with a production copy.
    cacheDir: process.env.NODE_ENV === 'production'
      ? 'node_modules/.vite-site-build'
      : 'node_modules/.vite-site-dev',
    plugins: [
      tailwindcss(),
      {
        name: 'local-affiliate-redirects',
        apply: 'serve', enforce: 'pre',
        configureServer(server) {
          server.middlewares.use((req,res,next)=>{
            if(!req.url?.startsWith('/go/'))return next();
            const slots = JSON.parse(readFileSync('src/lib/placements.json','utf8'));
            const dest = redirects(slots,partners,settings).get(req.url.split('?')[0]);
            if(!dest)return next();
            res.writeHead(302, {Location:dest,'Cache-Control':'no-store'});
            res.end();
          });
        }
      },
      // The browser server renderer needs MessageChannel, unavailable in Pages Workers.
      {
        name: 'cloudflare-react-edge',
        apply: 'build',
        config: () => ({
          resolve: { alias: [{ find: /^react-dom\/server$/, replacement: 'react-dom/server.edge' }] },
        }),
      },
    ],
  },
});
