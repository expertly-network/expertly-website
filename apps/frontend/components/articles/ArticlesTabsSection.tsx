'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArticlesGrid } from '@/components/articles/ArticlesGrid';
import { MyArticlesPanel } from '@/components/articles/MyArticlesPanel';
import { ArticlesTabsNav, type ArticlesTab } from '@/components/articles/ArticlesTabsNav';
import type { ArticleListItemDto } from '@shared/article';
import type { CategoryDto } from '@shared/category';

export function ArticlesTabsSection({
  articles,
  totalArticles,
  categories,
  myArticles,
  canWrite,
  initialTab = 'browse',
  initialServiceFilter = [],
  query = '',
}: {
  /** First page of the browse grid; the grid fetches further pages itself. */
  articles: ArticleListItemDto[];
  totalArticles: number;
  categories: CategoryDto[];
  myArticles: ArticleListItemDto[];
  canWrite: boolean;
  /** Set from ?tab=mine so a link straight to "My Articles" (e.g. from /library/articles/write's nav)
   * lands on the right panel instead of always defaulting to Browse. */
  initialTab?: ArticlesTab;
  /** From ?service=<id>: the browse grid starts filtered to that service. */
  initialServiceFilter?: string[];
  /** From ?q=: the hero's keyword search, applied to the browse grid. */
  query?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<ArticlesTab>(initialTab);

  // Mirrors the tab into the URL so it survives refresh and can be deep-linked (?tab=mine).
  function changeTab(next: ArticlesTab) {
    setTab(next);
    router.replace(next === 'mine' ? `${pathname}?tab=mine` : pathname, { scroll: false });
  }

  return (
    <div>
      {/* Only members/admins have a second tab (My Articles) and the Write button; for everyone else
          a lone "Browse Articles" tab would be an inert control, so the list starts straight away. */}
      {canWrite && <ArticlesTabsNav canWrite={canWrite} active={tab} onTabChange={changeTab} />}

      <div className={canWrite ? 'mt-8' : ''}>
        {tab === 'browse' ? (
          articles.length > 0 || initialServiceFilter.length > 0 || query ? (
            <ArticlesGrid
              initialArticles={articles}
              initialTotal={totalArticles}
              categories={categories}
              initialServiceFilter={initialServiceFilter}
              query={query}
            />
          ) : (
            <p className="py-16 text-center text-sm text-ink-3">No articles published yet — check back soon.</p>
          )
        ) : (
          <MyArticlesPanel articles={myArticles} />
        )}
      </div>
    </div>
  );
}
