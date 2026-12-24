import type { Metadata } from 'next';

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://scamtracker.geats.web.id';

/**
 * Metadata for a page that may appear in search engines. The root layout blocks indexing by default, so reports,
 * public-source rooms, profiles and account pages stay out of search results unless a page opts in with this.
 */
export function indexed({ title, description, path, absolute }: { title: string; description: string; path: string; absolute?: boolean }): Metadata {
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: { index: true, follow: true },
    // A page-level openGraph replaces the root one, so the shared image is named again here.
    openGraph: { type: 'website', siteName: 'ScamTracker', locale: 'id_ID', title, description, url: path, images: [{ url: '/opengraph-image', width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
  };
}
