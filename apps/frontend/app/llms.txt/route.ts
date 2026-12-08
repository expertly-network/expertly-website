import { getSiteUrlOrDefault } from '@/lib/env';
import { llmsText } from '@/lib/seo/llms';

// /llms.txt — see lib/seo/llms.ts. Not in middleware's matcher (.txt), like robots.txt.
export const revalidate = 86400;

export function GET(): Response {
  return new Response(llmsText(getSiteUrlOrDefault()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
