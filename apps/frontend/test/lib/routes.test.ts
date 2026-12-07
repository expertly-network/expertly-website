import { describe, expect, it } from 'vitest';
import { ARTICLE_WRITE_PATH, articlePath, articlesList, articleWritePath } from '../../lib/routes';

describe('routes', () => {
  it('builds the article list URL, with optional query', () => {
    expect(articlesList()).toBe('/library');
    expect(articlesList({ tab: 'mine' })).toBe('/library?tab=mine');
    expect(articlesList({ tab: 'mine', saved: 'draft' })).toBe('/library?tab=mine&saved=draft');
    expect(articlesList({ service: 'a b&c' })).toBe('/library?service=a+b%26c');
  });

  it('puts article pages and the write flow under /library/articles', () => {
    expect(articlePath('my-slug')).toBe('/library/articles/my-slug');
    expect(ARTICLE_WRITE_PATH).toBe('/library/articles/write');
    expect(articleWritePath()).toBe('/library/articles/write');
    expect(articleWritePath('abc-123')).toBe('/library/articles/write?edit=abc-123');
  });
});
