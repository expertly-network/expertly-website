import { isProductionSite } from '@/lib/seo/indexing';

// IndexNow ownership proof: serves the key the backend worker submits with (the same runtime
// INDEXNOW_KEY, set on both). Production only; anywhere else, or without a key, a 404.
export const dynamic = 'force-dynamic';

export function GET(): Response {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!isProductionSite() || !key || !/^[A-Za-z0-9-]{8,128}$/.test(key)) {
    return new Response('Not found', { status: 404 });
  }
  return new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
