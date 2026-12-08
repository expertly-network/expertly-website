import { JsonLd } from '@/components/seo/JsonLd';
import { CONTACT_EMAIL, FAVICON_PNG_SRC, SITE_DESCRIPTION, SOCIAL_PROFILES } from '@/lib/brand';
import { getSiteUrlOrDefault } from '@/lib/env';

/** schema.org Organization + WebSite for the home page: the brand as one entity, with its logo,
 *  description, contact and social profiles, so search and AI engines connect "GrowXQ" with them. */
export function siteJsonLd(site: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${site}/#organization`,
        name: 'GrowXQ',
        url: site,
        description: SITE_DESCRIPTION,
        // Google wants a square raster logo of at least 112×112px; the 192px PNG icon qualifies.
        logo: { '@type': 'ImageObject', url: `${site}${FAVICON_PNG_SRC}`, width: 192, height: 192 },
        email: CONTACT_EMAIL,
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: CONTACT_EMAIL },
        sameAs: Object.values(SOCIAL_PROFILES),
      },
      {
        '@type': 'WebSite',
        '@id': `${site}/#website`,
        name: 'GrowXQ',
        url: site,
        description: SITE_DESCRIPTION,
        inLanguage: 'en',
        publisher: { '@id': `${site}/#organization` },
      },
    ],
  };
}

export function SiteJsonLd() {
  return <JsonLd data={siteJsonLd(getSiteUrlOrDefault())} />;
}
