import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  output: 'static',
  redirects: { '/contact': '/#contact' },
  vite: { plugins: [tailwindcss()] },
});
