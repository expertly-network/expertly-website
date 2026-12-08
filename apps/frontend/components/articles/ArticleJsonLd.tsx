import { JsonLd } from '@/components/seo/JsonLd';
import { FAVICON_PNG_SRC } from '@/lib/brand';
import type { ArticleListItemDto } from '@shared/article';
import { getSiteUrlOrDefault } from '@/lib/env';
import { articlePath, memberPath } from '@/lib/routes';

// schema.org Article structured data, so search engines can show the article with its author,
// date and image. A non-executing data block; `<` is escaped so content can't close the tag.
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
