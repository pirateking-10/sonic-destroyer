// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// Where the site lives. When the custom domain is ready:
//   SITE -> 'https://yourdomain.com'   and   BASE -> '/'
const SITE = 'https://pirateking-10.github.io';
const BASE = '/sonic-destroyer';

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'ignore',
  integrations: [mdx(), sitemap()],
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
