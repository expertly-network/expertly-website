import { getSiteUrlOrDefault } from '@/lib/env';

/**
 * The only host search engines and AI crawlers may index. Every other deployment — dev
 * (dev.expertly.network), previews, local — tells crawlers to stay away, whatever its
 * NEXT_PUBLIC_SITE_URL says: dev lists its own origin first there, so "the configured canonical
 * origin" alone can't tell dev from production. Decided per container (each environment runs its
 * own), so cached routes like the sitemap and /llms.txt can use it too.
 */
export const PRODUCTION_HOST = 'growxq.com';

export function isProductionSite(): boolean {
  try {
    return new URL(getSiteUrlOrDefault()).host === PRODUCTION_HOST;
  } catch {
    return false;
  }
}

/** Sent on every page of a non-production deployment (middleware.ts). */
export const NON_PRODUCTION_ROBOTS_HEADER = 'noindex, nofollow, noarchive';
