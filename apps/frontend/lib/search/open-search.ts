// Opens the site-wide AI search modal (owned by FloatingSearch, mounted once in AppShell) from
// anywhere on the page, e.g. the homepage's "AI search" channel pill. A window event keeps callers
// decoupled from where the modal lives. With a query, the modal runs that search straight away.
export const OPEN_SEARCH_EVENT = 'growxq:open-search';

export function openSearch(query?: string) {
  window.dispatchEvent(new CustomEvent<{ query: string }>(OPEN_SEARCH_EVENT, { detail: { query: query ?? '' } }));
}

/** The query an open-search event carries ('' to open the modal empty). */
export function openSearchQuery(e: Event): string {
  return e instanceof CustomEvent && typeof e.detail?.query === 'string' ? e.detail.query : '';
}
