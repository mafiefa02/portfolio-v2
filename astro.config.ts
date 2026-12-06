import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { SITE } from './src/data/site.ts';

export default defineConfig({
  site: SITE,
  output: 'static',
  redirects: { '/contact': '/#contact' },
  // Allowlist: the home page is the only thing worth crawling. The /contact
  // redirect stub Astro emits is not.
  integrations: [sitemap({ filter: (page) => page === `${SITE}/` })],
  vite: { plugins: [tailwindcss()] },
});
