import { getSiteUrlOrDefault } from '@/lib/env';
import { isProductionSite } from '@/lib/seo/indexing';
import { llmsText } from '@/lib/seo/llms';

// /llms.txt — see lib/seo/llms.ts. Not in middleware's matcher (.txt), like robots.txt.
// Rendered per request, never at build time: isProductionSite() reads the runtime site URL, and CI
// builds without one, so a build-time render bakes the non-production answer into growxq.com
// (2026-12-08: robots.txt blocked AI crawlers, /llms.txt 404'd, the sitemap was empty).
export const dynamic = 'force-dynamic';

export function GET(): Response {
  // Only production describes itself to AI tools (lib/seo/indexing.ts).
  if (!isProductionSite()) return new Response('Not found', { status: 404 });
  return new Response(llmsText(getSiteUrlOrDefault()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
