import type { MetadataRoute } from 'next';

/**
 * Account and admin pages are not listed here. They carry noindex, and a crawler must be able to
 * open a page to see that. Blocking them could leave their bare addresses in search results.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: new URL('/sitemap.xml', process.env.SITE_URL ?? 'http://localhost:3000').toString(),
  };
}
