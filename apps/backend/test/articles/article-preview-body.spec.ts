import { describe, expect, it } from 'vitest';
import { deriveArticlePreviewBody } from '../../src/articles/article-preview-body';
import { countArticleWords } from '../../src/articles/word-count';

const words = (n: number, tag = 'w') => Array.from({ length: n }, (_, i) => `${tag}${i}`).join(' ');

describe('deriveArticlePreviewBody', () => {
  it('takes whole top-level blocks until at least 30% of the words, never cutting inside one', () => {
    // 10 paragraphs of 100 words: 30% is 300 words, so exactly the first three paragraphs.
    const paragraphs = Array.from({ length: 10 }, (_, i) => `<p>${words(100, `p${i}-`)}</p>`);
    const preview = deriveArticlePreviewBody(paragraphs.join(''));
    expect(preview).toBe(paragraphs.slice(0, 3).join(''));
  });

  it('keeps headings, lists and quotes intact and stops at the next block boundary', () => {
    const body = [
      `<h2>Intro</h2>`,
      `<p>${words(150)}</p>`,
      `<ul><li>${words(100, 'a')}</li><li>${words(100, 'b')}</li></ul>`,
      `<blockquote><p>${words(300, 'q')}</p></blockquote>`,
      `<p>${words(300, 'z')}</p>`,
    ].join('');
    const preview = deriveArticlePreviewBody(body);
    // 951 words → target 286: heading (1) + paragraph (150) = 151, + list (200) = 351 ≥ 286.
    expect(preview).toBe(body.split('<blockquote>')[0]);
    expect(countArticleWords(preview) / countArticleWords(body)).toBeGreaterThanOrEqual(0.3);
  });

  it('always includes the first block, even when it is longer than 30%', () => {
    const body = `<p>${words(600)}</p><p>${words(400, 'x')}</p>`;
    expect(deriveArticlePreviewBody(body)).toBe(`<p>${words(600)}</p>`);
  });

  it('never returns the whole article', () => {
    expect(deriveArticlePreviewBody(`<p>${words(900)}</p>`)).toBe('');
    const two = `<p>${words(10)}</p><p>${words(990, 'x')}</p>`;
    expect(deriveArticlePreviewBody(two)).toBe(`<p>${words(10)}</p>`);
  });

  it('keeps inline markup and links as the article sanitizer allows them', () => {
    const body = `<p>Read <strong>this</strong> and <a href="https://example.com" rel="noopener noreferrer nofollow">that</a> ${words(400)}</p><p>${words(600, 'x')}</p>`;
    const preview = deriveArticlePreviewBody(body);
    expect(preview).toContain('<strong>this</strong>');
    expect(preview).toContain('<a href="https://example.com" rel="noopener noreferrer nofollow">that</a>');
    expect(preview).not.toContain('x0');
  });

  it('handles line breaks inside a block and bare text between blocks', () => {
    const body = `<p>one<br />two ${words(400)}</p>loose ${words(50, 'l')}<p>${words(600, 'x')}</p>`;
    const preview = deriveArticlePreviewBody(body);
    expect(preview.startsWith('<p>one<br />two')).toBe(true);
    expect(preview).not.toContain('x0');
  });
});
