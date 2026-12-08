import { describe, expect, it } from 'vitest';
import { siteJsonLd } from '@/components/seo/SiteJsonLd';
import { CONTACT_EMAIL, SITE_DESCRIPTION, SOCIAL_PROFILES } from '@/lib/brand';

describe('siteJsonLd', () => {
  it('describes GrowXQ as one Organization with logo, contact and social profiles, published by the WebSite', () => {
    const graph = (siteJsonLd('https://growxq.com')['@graph'] as Record<string, unknown>[]) ?? [];
    const org = graph.find((n) => n['@type'] === 'Organization')!;
    const site = graph.find((n) => n['@type'] === 'WebSite')!;
    expect(org).toMatchObject({
      '@id': 'https://growxq.com/#organization',
      description: SITE_DESCRIPTION,
      email: CONTACT_EMAIL,
      sameAs: [SOCIAL_PROFILES.linkedin, SOCIAL_PROFILES.instagram],
      logo: { '@type': 'ImageObject', width: 192, height: 192 },
    });
    expect((org.logo as { url: string }).url).toMatch(/^https:\/\/growxq\.com\/brand\/favicon-192\.png/);
    expect(site).toMatchObject({ publisher: { '@id': 'https://growxq.com/#organization' }, inLanguage: 'en' });
  });
});
