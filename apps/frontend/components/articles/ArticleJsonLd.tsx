import { JsonLd } from '@/components/seo/JsonLd';
import { FAVICON_PNG_SRC } from '@/lib/brand';
import type { ArticleListItemDto } from '@shared/article';
import { getSiteUrlOrDefault } from '@/lib/env';
import { articlePath, memberPath } from '@/lib/routes';

/** Class on the sign-in prompt that stands in for the members-only rest of an article; the paywall
 *  markup below points search engines at it. */
export const ARTICLE_PAYWALL_CLASS = 'article-paywall';

// schema.org Article structured data, so search engines can show the article with its author,
// date and image. A non-executing data block; `<` is escaped so content can't close the tag.
// Signed out, only the opening ~30% is shown and the rest needs an account, so the article is
// marked as not free with the locked part named (Google's paywalled-content markup): a preview
// that ends in a sign-in prompt is then read as a paywall, not as hidden or cloaked content.
export function ArticleJsonLd({ article }: { article: ArticleListItemDto }) {
  const site = getSiteUrlOrDefault();
  const url = `${site}${articlePath(article.slug)}`;
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.excerpt,
    image: [article.coverImageUrl],
    datePublished: article.createdAt,
    dateModified: article.updatedAt,
    mainEntityOfPage: url,
    url,
    isAccessibleForFree: false,
    hasPart: { '@type': 'WebPageElement', isAccessibleForFree: false, cssSelector: `.${ARTICLE_PAYWALL_CLASS}` },
    articleSection: article.services.map((s) => s.name),
    keywords: [...article.services.map((s) => s.name), ...article.countries].join(', '),
    author: {
      '@type': 'Person',
      name: article.authorName,
      ...(article.authorSlug ? { url: `${site}${memberPath(article.authorSlug)}` } : {}),
      ...(article.authorHeadline ? { jobTitle: article.authorHeadline } : {}),
      ...(article.authorFirmName ? { worksFor: { '@type': 'Organization', name: article.authorFirmName } } : {}),
    },
    // The same entity as the home page's Organization data (components/seo/SiteJsonLd.tsx).
    publisher: {
      '@type': 'Organization',
      '@id': `${site}/#organization`,
      name: 'GrowXQ',
      url: site,
      logo: `${site}${FAVICON_PNG_SRC}`,
    },
  };
  return <JsonLd data={data} />;
}
