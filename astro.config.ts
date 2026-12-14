import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { SITE } from './src/data/site.ts';

export default defineConfig({
  site: SITE,
  output: 'static',
  // Allowlist: the home page is the only page worth crawling.
  integrations: [sitemap({ filter: (page) => page === `${SITE}/` })],
  vite: { plugins: [tailwindcss()] },
});
