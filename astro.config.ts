import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import rehypeKatex from 'rehype-katex';
import remarkMath from 'remark-math';
import { SITE } from './src/data/site.ts';

export default defineConfig({
  site: SITE,
  output: 'static',
  // Allowlist: the home page and the writing are the pages worth crawling.
  integrations: [sitemap({ filter: (page) => page === `${SITE}/` || page.startsWith(`${SITE}/blog/`) })],
  markdown: {
    // Math renders at build time, so a post ships no script for it. The
    // plugins need the remark pipeline, not Astro's default Markdown processor.
    processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] }),
    // Both themes ship as CSS variables, and prose.css picks one per mode.
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false },
  },
  vite: { plugins: [tailwindcss()] },
});
