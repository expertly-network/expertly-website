// Plain keyword search shared by the public list endpoints (GET /v1/events?q=, GET /v1/articles?q=).
// Instant matching only; the AI search (POST /v1/search) stays separate. Each meaningful word must
// match at least one of the searched columns; words are ANDed.

// The longest `q` a list endpoint accepts.
export const KEYWORD_QUERY_MAX_LENGTH = 200;

const BASE_STOPWORDS = [
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'from',
  'in',
  'near',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
  'about',
];

// Words a PostgREST `or=(…)` filter can carry safely: letters, digits, and inner hyphens/
// apostrophes/ampersands only (commas, parentheses, dots, % and * would change the filter itself).
// Plurals are trimmed so "webinars" finds "Webinar". At most 6 words. `extraStopwords` are the
// resource's own filler words ("events", "articles") that would otherwise match nothing useful.
export function keywordTerms(q: string, extraStopwords: readonly string[] = []): string[] {
  const stopwords = new Set([...BASE_STOPWORDS, ...extraStopwords]);
  const words = q
    .toLowerCase()
    .normalize('NFKC')
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}'&-]/gu, '').replace(/^[-'&]+|[-'&]+$/g, ''))
    .filter((w) => w.length >= 2 && !stopwords.has(w))
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  return [...new Set(words)].slice(0, 6);
}

// One `or` filter per term, for the Supabase query builder's .or(). `term` must come from
// keywordTerms (already stripped of filter syntax).
export function ilikeOrFilter(columns: readonly string[], term: string): string {
  return columns.map((c) => `${c}.ilike.*${term}*`).join(',');
}
