import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service';

// IndexNow (https://www.indexnow.org): tells Bing, Yandex, Seznam, Naver and the other
// participating engines the moment a public page changes, instead of waiting for a recrawl. Bing
// matters most here — ChatGPT's search draws on it.
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
// Only production is ever submitted; dev and previews are noindex (frontend lib/seo/indexing.ts).
const PRODUCTION_HOST = 'growxq.com';
// The protocol allows 10,000 URLs per request.
const MAX_URLS = 10_000;
const REQUEST_TIMEOUT_MS = 10_000;
const KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;

export interface IndexNowConfig {
  key: string;
  site: string;
}

/** Production + a valid key, or null (the feature is off). */
export function indexNowConfig(env: Record<string, string | undefined> = process.env): IndexNowConfig | null {
  const key = env.INDEXNOW_KEY?.trim();
  const site = env.SITE_URL?.trim().replace(/\/+$/, '');
  if (!key || !KEY_PATTERN.test(key) || !site) return null;
  try {
    const url = new URL(site);
    return url.protocol === 'https:' && url.host === PRODUCTION_HOST ? { key, site: url.origin } : null;
  } catch {
    return null;
  }
}

/**
 * Submits the public article and member-profile URLs that changed since the previous run. The
 * "since" mark is kept in memory: a worker restart starts from a short look-back, and anything a
 * gap misses is still found through the sitemap — IndexNow only makes discovery faster.
 */
@Injectable()
export class IndexNowService {
  private readonly logger = new Logger(IndexNowService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /** Public URLs (article and member pages) whose rows changed after `since`. */
  async changedUrls(site: string, since: Date): Promise<string[]> {
    const sinceIso = since.toISOString();
    const [articles, members] = await Promise.all([
      this.supabase.db
        .from('articles')
        .select('slug')
        .eq('status', 'published')
        .gt('updated_at', sinceIso)
        .limit(MAX_URLS),
      this.supabase.db
        .from('member_profiles')
        .select('slug')
        .eq('status', 'active')
        .gt('updated_at', sinceIso)
        .limit(MAX_URLS),
    ]);
    if (articles.error) throw new Error(`IndexNow: loading changed articles failed: ${articles.error.message}`);
    if (members.error) throw new Error(`IndexNow: loading changed members failed: ${members.error.message}`);
    const urls = [
      ...(articles.data ?? []).map((row) => `${site}/library/articles/${encodeURIComponent(row.slug)}`),
      ...(members.data ?? []).map((row) => `${site}/members/${encodeURIComponent(row.slug)}`),
    ];
    return [...new Set(urls)].slice(0, MAX_URLS);
  }

  /** Sends `urls` to IndexNow. True when accepted (200/202). */
  async submit(config: IndexNowConfig, urls: string[]): Promise<boolean> {
    if (urls.length === 0) return true;
    try {
      const res = await fetch(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host: new URL(config.site).host,
          key: config.key,
          // Served by the frontend (app/indexnow-key.txt/route.ts) from the same INDEXNOW_KEY.
          keyLocation: `${config.site}/indexnow-key.txt`,
          urlList: urls,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.status === 200 || res.status === 202) {
        this.logger.log(`IndexNow: submitted ${urls.length} URL(s).`);
        return true;
      }
      this.logger.warn(`IndexNow: ${urls.length} URL(s) rejected with HTTP ${res.status}.`);
      return false;
    } catch (err) {
      this.logger.warn(`IndexNow: submit failed: ${err instanceof Error ? err.message : String(err)}`);
      return false;
    }
  }
}
