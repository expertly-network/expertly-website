// Free-text keyword search over the public articles list (GET /v1/articles?q=): each meaningful
// word must appear in the title or the summary (excerpt). Word rules: common/keyword-search.ts.
import { ilikeOrFilter, keywordTerms } from '../common/keyword-search';

export const ARTICLE_KEYWORD_COLUMNS = ['title', 'excerpt'] as const;

const ARTICLE_STOPWORDS = ['article', 'articles'];

export function articleKeywordTerms(q: string): string[] {
  return keywordTerms(q, ARTICLE_STOPWORDS);
}

// One `or` filter per term, for the Supabase query builder's .or().
export function articleKeywordOrFilter(term: string): string {
  return ilikeOrFilter(ARTICLE_KEYWORD_COLUMNS, term);
}
