import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ host: 'growxq.com', launched: true, site: 'https://growxq.com' }));

vi.mock('next/headers', () => ({
  headers: async () => new Map([['host', state.host]]),
}));
vi.mock('@/lib/env', () => ({
  getSiteUrlOrDefault: () => state.site,
  isSiteLaunched: () => state.launched,
  resolveSiteUrl: (host: string | null) => (host === 'growxq.com' ? 'https://growxq.com' : 'https://dev.growxq.com'),
}));

import robots, { dynamic } from '../../app/robots';

type Rule = { userAgent: string | string[]; allow?: string; disallow?: string | string[] };

beforeEach(() => {
  state.host = 'growxq.com';
  state.launched = true;
  state.site = 'https://growxq.com';
});

describe('robots', () => {
  // CI builds without the runtime site URL; a build-time render would bake the non-production
  // answer into growxq.com (2026-12-08).
  it('renders per request, never at build time', () => {
    expect(dynamic).toBe('force-dynamic');
  });

  it('names the AI crawlers in their own group, allowed, with the same private paths as everyone else', async () => {
    const result = await robots();
    const rules = result.rules as Rule[];
    const ai = rules.find((r) => Array.isArray(r.userAgent))!;
    const everyone = rules.find((r) => r.userAgent === '*')!;
    for (const bot of [
      'OAI-SearchBot',
      'PerplexityBot',
      'Claude-SearchBot',
      'GPTBot',
      'ClaudeBot',
      'Google-Extended',
    ]) {
      expect(ai.userAgent).toContain(bot);
    }
    expect(ai.allow).toBe('/');
    expect(ai.disallow).toEqual(everyone.disallow);
    expect(everyone.disallow).toEqual(expect.arrayContaining(['/admin', '/dashboard', '/api/', '/*?q=', '/*&q=']));
    expect(result.sitemap).toBe('https://growxq.com/sitemap.xml');
  });

  it('keeps every crawler out of other hosts and before launch', async () => {
    state.host = 'dev.growxq.com';
    expect((await robots()).rules).toEqual({ userAgent: '*', disallow: '/' });
    state.host = 'growxq.com';
    state.launched = false;
    expect((await robots()).rules).toEqual({ userAgent: '*', disallow: '/' });
  });

  it('on any deployment but growxq.com, lets only Google and Bing in (to see noindex) and lists no sitemap', async () => {
    for (const site of ['https://dev.expertly.network', 'http://localhost:3000']) {
      state.site = site;
      state.host = new URL(site).host;
      const result = await robots();
      expect(result.rules).toEqual([
        { userAgent: ['Googlebot', 'Bingbot'], allow: '/' },
        { userAgent: '*', disallow: '/' },
      ]);
      expect(result.sitemap).toBeUndefined();
    }
  });
});
