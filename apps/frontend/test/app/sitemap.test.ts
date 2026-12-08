import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ articles: vi.fn(), members: vi.fn() }));

vi.mock('@/lib/api/server', () => ({
  getArticlesServer: mocks.articles,
  getMembersPageServer: mocks.members,
}));
const env = vi.hoisted(() => ({ site: 'https://growxq.com' }));
vi.mock('@/lib/env', () => ({ getSiteUrlOrDefault: () => env.site }));

import sitemap, { dynamic } from '../../app/sitemap';

function memberPage(slugs: string[], total: number) {
  return { items: slugs.map((slug) => ({ slug })), total };
}

beforeEach(() => {
  mocks.articles.mockReset();
  mocks.members.mockReset();
});

describe('sitemap', () => {
  // CI builds without the runtime site URL; a build-time render would bake the non-production
  // answer into growxq.com (2026-12-08).
  it('renders per request, never at build time', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('lists the public pages, every article and every member profile', async () => {
    mocks.articles.mockResolvedValue({
      items: [{ slug: 'vat-guide', updatedAt: '2026-12-01T00:00:00.000Z' }],
      total: 1,
    });
    mocks.members.mockResolvedValue(memberPage(['suril-mehta', 'swetha-prasad'], 2));

    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain('https://growxq.com/');
    expect(urls).toContain('https://growxq.com/members');
    expect(urls).toContain('https://growxq.com/library/articles/vat-guide');
    expect(urls).toContain('https://growxq.com/members/suril-mehta');
    expect(urls).toContain('https://growxq.com/members/swetha-prasad');
    expect(mocks.members).toHaveBeenCalledWith('?sort=newest&page=1&pageSize=50');
  });

  it('pages through members until the total is reached, without duplicates', async () => {
    mocks.articles.mockResolvedValue({ items: [], total: 0 });
    const first = Array.from({ length: 50 }, (_, i) => `m-${i}`);
    mocks.members
      .mockResolvedValueOnce(memberPage(first, 52))
      .mockResolvedValueOnce(memberPage(['m-49', 'm-50', 'm-51'], 52));

    const memberUrls = (await sitemap()).filter((e) => e.url.includes('/members/'));
    expect(mocks.members).toHaveBeenCalledTimes(2);
    expect(mocks.members).toHaveBeenLastCalledWith('?sort=newest&page=2&pageSize=50');
    expect(memberUrls).toHaveLength(52);
    expect(new Set(memberUrls.map((e) => e.url)).size).toBe(52);
  });

  it('keeps the rest of the sitemap when one API fails', async () => {
    mocks.articles.mockRejectedValue(new Error('down'));
    mocks.members.mockResolvedValue(memberPage(['suril-mehta'], 1));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain('https://growxq.com/members/suril-mehta');
    expect(urls).toContain('https://growxq.com/library');
  });

  it('is empty on any deployment but growxq.com', async () => {
    env.site = 'https://dev.expertly.network';
    try {
      expect(await sitemap()).toEqual([]);
    } finally {
      env.site = 'https://growxq.com';
    }
  });
});
