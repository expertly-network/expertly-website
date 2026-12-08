import { describe, expect, it } from 'vitest';
import { buildArticlesQueryString } from '@/lib/api/articles-query';

describe('buildArticlesQueryString', () => {
  it('sends the keyword search as q alongside the other filters', () => {
    expect(buildArticlesQueryString({ q: 'transfer pricing', country: ['India'], page: 2, pageSize: 30 })).toBe(
      '?country=India&q=transfer+pricing&page=2&pageSize=30'
    );
  });

  it('leaves q out when empty', () => {
    expect(buildArticlesQueryString({ q: '', page: 1 })).toBe('?page=1');
  });
});
