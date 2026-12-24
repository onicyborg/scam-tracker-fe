import type { MetadataRoute } from 'next';
import { indexedPaths } from '@/lib/check-guides';
import { siteUrl } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  return indexedPaths.map(path => ({ url: new URL(path, siteUrl).href }));
}
