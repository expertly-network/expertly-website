import sanitizeHtml from 'sanitize-html';
import { ARTICLE_BODY_SANITIZE_OPTIONS } from './sanitize-article-body';
import { countArticleWords } from './word-count';

// Share of an article's words a signed-out reader sees (GET /v1/articles/:idOrSlug/preview).
export const PREVIEW_WORD_SHARE = 0.3;

// Void tags the article sanitizer allows: they open no element, so they don't change depth.
const VOID_TAGS = new Set(['br']);
const TAG = /<(\/?)([a-z][a-z0-9]*)\b[^>]*?(\/?)>/gi;

/**
 * The opening of a stored (already sanitized) article body: whole top-level blocks — paragraphs,
 * headings, lists, quotes — until at least PREVIEW_WORD_SHARE of the words are included, never
 * cutting inside a block, always at least the first block and never the whole article. Re-sanitized
 * with the article rules, so a malformed stored body can't produce unbalanced markup. The rest of
 * the body never leaves the server.
 */
export function deriveArticlePreviewBody(body: string): string {
  const blocks = topLevelBlocks(body);
  const total = countArticleWords(body);
  if (blocks.length <= 1 || total === 0) return '';
  const target = Math.ceil(total * PREVIEW_WORD_SHARE);
  let words = 0;
  let end = 0;
  // Stop one block short of the end, so the preview is never the whole article.
  while (end < blocks.length - 1 && (end === 0 || words < target)) {
    words += countArticleWords(blocks[end]);
    end += 1;
  }
  return sanitizeHtml(blocks.slice(0, end).join(''), ARTICLE_BODY_SANITIZE_OPTIONS).trim();
}

// Splits HTML into its top-level pieces (each element at depth 0, or a run of bare text).
function topLevelBlocks(html: string): string[] {
  const blocks: string[] = [];
  let depth = 0;
  let start = 0;
  let match: RegExpExecArray | null;
  TAG.lastIndex = 0;
  while ((match = TAG.exec(html))) {
    const [raw, closing, name, selfClosing] = match;
    const tag = name.toLowerCase();
    if (depth === 0 && match.index > start && html.slice(start, match.index).trim()) {
      blocks.push(html.slice(start, match.index));
      start = match.index;
    }
    if (VOID_TAGS.has(tag) || selfClosing) {
      if (depth === 0) {
        start = match.index + raw.length;
      }
      continue;
    }
    if (closing) {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        blocks.push(html.slice(start, match.index + raw.length));
        start = match.index + raw.length;
      }
    } else {
      if (depth === 0) start = match.index;
      depth += 1;
    }
  }
  if (html.slice(start).trim()) blocks.push(html.slice(start));
  return blocks.filter((block) => block.trim());
}
