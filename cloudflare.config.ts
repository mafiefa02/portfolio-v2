import { defineConfig } from 'cf/config';

export default defineConfig({
  accountId: '4069016251bb0190131077cef4e5783b',
  worker: {
    name: 'afiefabd-portfolio',
    compatibilityDate: '2026-12-06',
    assets: {
      htmlHandling: 'auto-trailing-slash',
      notFoundHandling: '404-page',
    },
    domains: ['www.afiefabd.com', 'afiefabd.com'],
  },
});
