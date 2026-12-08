import { describe, expect, it } from 'vitest';
import { articleKeywordOrFilter, articleKeywordTerms } from '../../src/articles/keyword-search';

describe('articleKeywordTerms', () => {
  it('drops article filler words and the shared stopwords', () => {
    expect(articleKeywordTerms('Articles about GST in India')).toEqual(['gst', 'india']);
  });

  it('strips characters that would break a PostgREST or-filter', () => {
    expect(articleKeywordTerms('tax),title.eq.x (IBC*)')).toEqual(['taxtitleeqx', 'ibc']);
  });
});

describe('articleKeywordOrFilter', () => {
  it('matches the term against the title and the summary', () => {
    expect(articleKeywordOrFilter('gst')).toBe('title.ilike.*gst*,excerpt.ilike.*gst*');
  });
});
