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
  adapter: cloudflare({
    platformProxy: {
      enabled: true,
    },
    imageService: 'compile',
  }),
  integrations: [
    mdx(),
    react(),
    sitemap({
      filter: (page) => !page.includes('/api/') && !page.includes('?'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
