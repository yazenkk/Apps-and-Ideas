import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

const site = process.env.PUBLIC_SITE_URL ?? 'https://theidiotsdatabase.com';

// Private or purely functional pages stay out of the sitemap.
const hidden = ['/g/', '/r/', '/newsletter/', '/404'];

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: [
    preact(),
    sitemap({ filter: (page) => !hidden.some((path) => new URL(page).pathname.startsWith(path)) }),
  ],
});
