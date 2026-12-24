import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

/** Private pages are not listed here: crawlers have to open them to read their noindex tag. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' }, sitemap: new URL('/sitemap.xml', siteUrl).href };
}
