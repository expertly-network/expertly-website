import { getSiteUrlOrDefault } from '@/lib/env';
import { isProductionSite } from '@/lib/seo/indexing';
import { llmsText } from '@/lib/seo/llms';

// /llms.txt — see lib/seo/llms.ts. Not in middleware's matcher (.txt), like robots.txt.
export const revalidate = 86400;

export function GET(): Response {
  // Only production describes itself to AI tools (lib/seo/indexing.ts).
  if (!isProductionSite()) return new Response('Not found', { status: 404 });
  return new Response(llmsText(getSiteUrlOrDefault()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
