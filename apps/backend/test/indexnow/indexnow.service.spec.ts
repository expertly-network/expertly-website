import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseService } from '../../src/auth/supabase.service';
import { IndexNowService, indexNowConfig } from '../../src/indexnow/indexnow.service';
import { IndexNowLoop } from '../../src/search-worker/indexnow.loop';

const PROD = { INDEXNOW_KEY: 'abc123def456', SITE_URL: 'https://growxq.com/' };

describe('indexNowConfig', () => {
  it('is on only for https://growxq.com with a valid key', () => {
    expect(indexNowConfig(PROD)).toEqual({ key: 'abc123def456', site: 'https://growxq.com' });
    expect(indexNowConfig({ ...PROD, SITE_URL: 'https://dev.expertly.network' })).toBeNull();
    expect(indexNowConfig({ ...PROD, SITE_URL: 'http://growxq.com' })).toBeNull();
    expect(indexNowConfig({ ...PROD, INDEXNOW_KEY: 'short' })).toBeNull();
    expect(indexNowConfig({ ...PROD, INDEXNOW_KEY: undefined })).toBeNull();
    expect(indexNowConfig({ INDEXNOW_KEY: 'abc123def456' })).toBeNull();
  });
});

// A chainable stand-in for supabase.db.from(table).select().eq().gt().limit().
function fakeSupabase(rows: Record<string, { slug: string }[]>) {
  const calls: { table: string; filters: unknown[][] }[] = [];
  const db = {
    from(table: string) {
      const call = { table, filters: [] as unknown[][] };
      calls.push(call);
      const chain = {
        select: () => chain,
        eq: (...args: unknown[]) => (call.filters.push(['eq', ...args]), chain),
        gt: (...args: unknown[]) => (call.filters.push(['gt', ...args]), chain),
        limit: async () => ({ data: rows[table] ?? [], error: null }),
      };
      return chain;
    },
  };
  return { service: new IndexNowService({ db } as unknown as SupabaseService), calls };
}

afterEach(() => vi.unstubAllGlobals());

describe('IndexNowService', () => {
  it('lists changed published articles and active member profiles as growxq.com URLs', async () => {
    const { service, calls } = fakeSupabase({
      articles: [{ slug: 'vat-guide' }],
      member_profiles: [{ slug: 'jane-doe' }, { slug: 'jane-doe' }],
    });
    const since = new Date('2026-12-08T10:00:00Z');
    const urls = await service.changedUrls('https://growxq.com', since);
    expect(urls).toEqual(['https://growxq.com/library/articles/vat-guide', 'https://growxq.com/members/jane-doe']);
    expect(calls.find((c) => c.table === 'articles')?.filters).toEqual([
      ['eq', 'status', 'published'],
      ['gt', 'updated_at', since.toISOString()],
    ]);
    expect(calls.find((c) => c.table === 'member_profiles')?.filters).toContainEqual(['eq', 'status', 'active']);
  });

  it('posts host, key, key location and URLs to IndexNow', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ status: 202 });
    vi.stubGlobal('fetch', fetchMock);
    const { service } = fakeSupabase({});
    const ok = await service.submit({ key: 'abc123def456', site: 'https://growxq.com' }, [
      'https://growxq.com/members/a',
    ]);
    expect(ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.indexnow.org/indexnow');
    expect(JSON.parse(init.body as string)).toEqual({
      host: 'growxq.com',
      key: 'abc123def456',
      keyLocation: 'https://growxq.com/indexnow-key.txt',
      urlList: ['https://growxq.com/members/a'],
    });
  });

  it('sends nothing for no URLs, and reports a rejection or network error as false', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { service } = fakeSupabase({});
    const config = { key: 'abc123def456', site: 'https://growxq.com' };
    expect(await service.submit(config, [])).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce({ status: 403 });
    expect(await service.submit(config, ['https://growxq.com/x'])).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await service.submit(config, ['https://growxq.com/x'])).toBe(false);
  });
});

describe('IndexNowLoop', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('moves its "since" mark forward only after a successful submit', async () => {
    vi.stubEnv('INDEXNOW_KEY', PROD.INDEXNOW_KEY);
    vi.stubEnv('SITE_URL', PROD.SITE_URL);
    const changedUrls = vi.fn().mockResolvedValue(['https://growxq.com/members/a']);
    const submit = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const loop = new IndexNowLoop({ changedUrls, submit } as unknown as IndexNowService);
    await loop.tick();
    await loop.tick();
    await loop.tick();
    const sinces = changedUrls.mock.calls.map(([, since]) => (since as Date).getTime());
    expect(sinces[1]).toBe(sinces[0]); // failed submit → retried from the same mark
    expect(sinces[2]).toBeGreaterThan(sinces[1]); // succeeded → moved on
  });

  it('does nothing off production', async () => {
    vi.stubEnv('SITE_URL', 'https://dev.expertly.network');
    vi.stubEnv('INDEXNOW_KEY', PROD.INDEXNOW_KEY);
    const changedUrls = vi.fn();
    await new IndexNowLoop({ changedUrls, submit: vi.fn() } as unknown as IndexNowService).tick();
    expect(changedUrls).not.toHaveBeenCalled();
  });
});
