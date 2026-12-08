'use client';

import { useRouter } from 'next/navigation';
import { HeroKeywordSearch } from '@/components/search/HeroKeywordSearch';
import { LIBRARY_PATH } from '@/lib/routes';

// Keyword search over the Library grid (?q=, GET /v1/articles?q=: title and summary). The grid
// keeps its own category / country / service filters and refetches with the new keywords.
export function ArticlesHeroSearch({ query = '' }: { query?: string }) {
  const router = useRouter();

  function search(q: string) {
    router.push(q ? `${LIBRARY_PATH}?q=${encodeURIComponent(q)}` : LIBRARY_PATH, { scroll: false });
  }

  return (
    <HeroKeywordSearch
      id="library-search"
      label="Search articles"
      placeholder="Search articles, e.g. transfer pricing, GST…"
      phonePlaceholder="Search articles…"
      query={query}
      onSearch={search}
      aiScope="articles"
    />
  );
}
