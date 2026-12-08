import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { getSiteUrlOrDefault, isSiteLaunched, resolveSiteUrl } from '@/lib/env';
import { ARTICLE_WRITE_PATH } from '@/lib/routes';
import { isProductionSite } from '@/lib/seo/indexing';

/**
 * AI crawlers GrowXQ welcomes — all allowed, decided 2026-12-08:
 * - answer engines that quote and link back: OpenAI (OAI-SearchBot, ChatGPT-User), Perplexity
 *   (PerplexityBot, Perplexity-User), Anthropic (Claude-SearchBot, Claude-User);
 * - model-training crawlers, so the models themselves learn GrowXQ and its experts: GPTBot,
 *   ClaudeBot, Google-Extended (Gemini), Applebot-Extended, CCBot (Common Crawl), meta-externalagent.
 * To opt out of training later, move those into a group with `disallow: '/'`.
 */
const AI_CRAWLERS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
  'ClaudeBot',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'meta-externalagent',
] as const;

// Rendered per request, never at build time: isProductionSite() reads the runtime site URL, and CI
// builds without one, so a build-time render bakes the non-production answer into growxq.com
// (2026-12-08: robots.txt blocked AI crawlers, /llms.txt 404'd, the sitemap was empty).
export const dynamic = 'force-dynamic';

// Only the canonical domain is indexed, and only once launched; any other configured host (e.g. the
// dev domain), or any host before launch, asks crawlers to stay out.
export default async function robots(): Promise<MetadataRoute.Robots> {
  // Not production (dev, previews, local): Google and Bing may still fetch pages, only so they see
  // each page's noindex and drop anything already indexed; every other crawler — the AI ones
  // included — is kept out entirely.
  if (!isProductionSite()) {
    return {
      rules: [
        { userAgent: ['Googlebot', 'Bingbot'], allow: '/' },
        { userAgent: '*', disallow: '/' },
      ],
    };
  }

  const site = getSiteUrlOrDefault();
  const h = await headers();
  const host = resolveSiteUrl(h.get('x-forwarded-host') ?? h.get('host'));
  if (host !== site || !isSiteLaunched()) return { rules: { userAgent: '*', disallow: '/' } };

  const disallow = [
    '/admin',
    '/dashboard',
    '/consultations',
    '/apply',
    ARTICLE_WRITE_PATH,
    '/api/',
    '/auth/',
    '/login',
    // Keyword-search results (?q= on Library, Events, Members, Technology, Tools): endless thin
    // variants of the listing pages. Filters and pagination stay crawlable; their canonical tag
    // already points at the clean listing URL.
    '/*?q=',
    '/*&q=',
  ];
  return {
    rules: [
      // AI search and assistant crawlers, named so the policy is explicit (and easy to change per
      // crawler). A crawler that matches a named group ignores the `*` group, so it repeats the
      // same private paths.
      { userAgent: [...AI_CRAWLERS], allow: '/', disallow },
      { userAgent: '*', allow: '/', disallow },
    ],
    sitemap: `${site}/sitemap.xml`,
    host: site,
  };
}
