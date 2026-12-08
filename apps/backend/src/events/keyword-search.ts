// Free-text keyword search over the public events list (GET /v1/events?q=). The word rules are
// shared with the articles list (common/keyword-search.ts); this file names the events columns.
import { ilikeOrFilter, keywordTerms as sharedKeywordTerms } from '../common/keyword-search';

export const KEYWORD_COLUMNS = ['title', 'description', 'event_type', 'organiser_name', 'city', 'country'] as const;

const EVENT_STOPWORDS = ['events', 'event', 'upcoming'];

export function keywordTerms(q: string): string[] {
  return sharedKeywordTerms(q, EVENT_STOPWORDS);
}

// One `or` filter per term, for the Supabase query builder's .or().
export function keywordOrFilter(term: string): string {
  return ilikeOrFilter(KEYWORD_COLUMNS, term);
}
