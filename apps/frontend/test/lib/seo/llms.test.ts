import { describe, expect, it } from 'vitest';
import { FAQ_MEMBERSHIP } from '@/lib/faq';
import { llmsText } from '@/lib/seo/llms';

describe('llmsText', () => {
  const text = llmsText('https://growxq.com');

  it('follows the llms.txt shape: H1, summary quote, then link sections', () => {
    const lines = text.split('\n');
    expect(lines[0]).toBe('# GrowXQ');
    expect(lines[2].startsWith('> ')).toBe(true);
    expect(text).toContain('## Main sections');
    expect(text).toContain('- [Members](https://growxq.com/members): ');
    expect(text).toContain('- [Sitemap](https://growxq.com/sitemap.xml): ');
  });

  it('quotes the published FAQ answers it relies on, so none is silently missing', () => {
    for (const q of ['Who can join GrowXQ?', 'How are members onboarded?', 'What does membership cost?']) {
      const answer = FAQ_MEMBERSHIP.find((e) => e.q === q)?.a;
      expect(answer).toBeTruthy();
      expect(text).toContain(answer!);
    }
  });
});
