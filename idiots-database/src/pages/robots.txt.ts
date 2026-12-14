import type { APIRoute } from 'astro';

// Private links are not blocked here on purpose: search engines must be able to
// open a page to see its "noindex" instruction.
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nDisallow: /api/\n\nSitemap: ${new URL('sitemap-index.xml', site)}\n`);
