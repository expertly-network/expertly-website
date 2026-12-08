'use client';

import { useRouter, usePathname } from 'next/navigation';
import { HeroKeywordSearch } from '@/components/search/HeroKeywordSearch';
import { filtersToSearchParams, type MemberFilters } from '@/lib/members/search-params';

// Submits the same q filter param the rest of the directory's URL-driven filter state uses.
export function DirectoryHeroSearch({ filters }: { filters: MemberFilters }) {
  const router = useRouter();
  const pathname = usePathname();

  function search(q: string) {
    const params = filtersToSearchParams({ ...filters, q: q || undefined });
    router.replace(`${pathname}${params.toString() ? `?${params.toString()}` : ''}`);
  }

  return (
    <HeroKeywordSearch
      id="directory-search"
      label="Search members"
      placeholder="Search by name, practice, location, firm…"
      phonePlaceholder="Name, practice, city…"
      query={filters.q ?? ''}
      onSearch={search}
      aiScope="members"
    />
  );
}
