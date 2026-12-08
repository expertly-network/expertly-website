import { describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ site: 'https://growxq.com' }));
vi.mock('@/lib/env', () => ({ getSiteUrlOrDefault: () => env.site }));

import { isProductionSite } from '@/lib/seo/indexing';

describe('isProductionSite', () => {
  it('is true only for growxq.com', () => {
    const cases: Array<[string, boolean]> = [
      ['https://growxq.com', true],
      ['https://dev.expertly.network', false],
      ['https://www.growxq.com', false],
      ['https://growxq.com.evil.example', false],
      ['http://localhost:3000', false],
      ['not a url', false],
    ];
    for (const [site, expected] of cases) {
      env.site = site;
      expect(isProductionSite(), site).toBe(expected);
    }
  });
});
