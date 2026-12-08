// Page URLs for the renamed content sections, in one place so a future rename or move is a one-file
// change. (The old /articles, /learnings, /perks and /templates URLs redirect here: next.config.js.)
//
// The Library holds only articles for now, so its list lives at /library and each article at
// /library/articles/<slug>. When the Library gains other formats (podcasts etc.), the article list can
// move to ARTICLES_PATH by changing `articlesList` below. Article pages already sit at their final URL.

export const LIBRARY_PATH = '/library';
/** Prefix of every article page (and of the write flow). */
export const ARTICLES_PATH = `${LIBRARY_PATH}/articles`;
export const ARTICLE_WRITE_PATH = `${ARTICLES_PATH}/write`;
export const TECHNOLOGY_PATH = '/technology';
export const TOOLS_PATH = '/tools';

/** The article list, optionally filtered (`{ service }`) or on a tab (`{ tab: 'mine' }`). */
export function articlesList(params?: Record<string, string>): string {
  const query = params ? new URLSearchParams(params).toString() : '';
  return query ? `${LIBRARY_PATH}?${query}` : LIBRARY_PATH;
}

/** One article's page. Takes a slug, or an id (the page redirects an id to the slug URL). */
export function articlePath(slugOrId: string): string {
  return `${ARTICLES_PATH}/${slugOrId}`;
}

/** The write flow, editing an existing article when `articleId` is given. */
export function articleWritePath(articleId?: string): string {
  return articleId ? `${ARTICLE_WRITE_PATH}?edit=${encodeURIComponent(articleId)}` : ARTICLE_WRITE_PATH;
}

/** A member's public profile. */
export function memberPath(slug: string): string {
  return `/members/${slug}`;
}
