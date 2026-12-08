import { describe, expect, it } from 'vitest';
import { FAQ_CLIENTS, FAQ_MEMBERSHIP, faqJsonLd } from '@/lib/faq';

describe('faqJsonLd', () => {
  it('turns every entry into a Question with its accepted Answer, in order', () => {
    const entries = [...FAQ_MEMBERSHIP, ...FAQ_CLIENTS];
    const data = faqJsonLd(entries) as {
      '@type': string;
      mainEntity: { name: string; acceptedAnswer: { text: string } }[];
    };
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity).toHaveLength(entries.length);
    expect(data.mainEntity[0]).toMatchObject({ name: entries[0].q, acceptedAnswer: { text: entries[0].a } });
  });
});
