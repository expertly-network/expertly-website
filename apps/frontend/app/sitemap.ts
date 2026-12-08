import type { MetadataRoute } from 'next';
import { getArticlesServer, getMembersPageServer } from '@/lib/api/server';
import { BRAND_PATH } from '@/lib/brand-assets';
import { getSiteUrlOrDefault } from '@/lib/env';
import { isProductionSite } from '@/lib/seo/indexing';
import { LIBRARY_PATH, TECHNOLOGY_PATH, TOOLS_PATH, articlePath, memberPath } from '@/lib/routes';

// Rendered per request, never at build time: isProductionSite() reads the runtime site URL, and CI
// builds without one, so a build-time render bakes the non-production answer into growxq.com
// (2026-12-08: robots.txt blocked AI crawlers, /llms.txt 404'd, the sitemap was empty).
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50; // the articles and members APIs' maximum
const MAX_PAGES = 200; // safety bound: 10,000 of each

// Public pages, every published article and every listed member profile. Member profiles are
// listed because signed-out visitors (and crawlers) see their public preview: name, headline, firm,
// services and bio. The sitemap protocol allows 50,000 URLs per file, far above MAX_PAGES.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Only production lists its pages (lib/seo/indexing.ts).
  if (!isProductionSite()) return [];
  const site = getSiteUrlOrDefault();
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${site}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${site}${LIBRARY_PATH}`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${site}/events`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${site}/members`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${site}/membership`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${site}/faq`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${site}${TOOLS_PATH}`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${site}${TECHNOLOGY_PATH}`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${site}${BRAND_PATH}`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  // Fetched side by side; either API failing drops only its own section, never the whole sitemap.
  const [articles, members] = await Promise.all([articleEntries(site), memberEntries(site)]);
  return [...staticPages, ...articles, ...members];
}

async function articleEntries(site: string): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { items, total } = await getArticlesServer({ page, pageSize: PAGE_SIZE });
      for (const a of items) {
        entries.push({
          url: `${site}${articlePath(a.slug)}`,
          lastModified: new Date(a.updatedAt),
          changeFrequency: 'monthly',
          priority: 0.8,
        });
      }
      if (items.length < PAGE_SIZE || entries.length >= total) break;
    }
  } catch {
    // The API being down shouldn't take the sitemap down; serve what was collected.
  }
  return entries;
}

async function memberEntries(site: string): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      // "newest" is a stable order, so paging doesn't skip or repeat members; `seen` guards anyway.
      const { items, total } = await getMembersPageServer(`?sort=newest&page=${page}&pageSize=${PAGE_SIZE}`);
      for (const m of items) {
        if (seen.has(m.slug)) continue;
        seen.add(m.slug);
        // The list carries no profile edit date, so no lastModified (a wrong one is worse than none).
        entries.push({ url: `${site}${memberPath(m.slug)}`, changeFrequency: 'weekly', priority: 0.7 });
      }
      if (items.length < PAGE_SIZE || seen.size >= total) break;
    }
  } catch {
    // As for articles: keep what was collected.
  }
  return entries;
}
