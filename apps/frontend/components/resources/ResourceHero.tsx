import type { ReactNode } from 'react';
import { PageHero } from '@/components/layout/PageHero';
import { HeroKeywordSearch } from '@/components/search/HeroKeywordSearch';

// Perks / Learnings hero: the shared PageHero with the shared hero search box. The whole list is
// already loaded, so a search just narrows it in place (on Enter / Find, like every other hero).
// No AI search line: AI search doesn't cover tools or videos yet.
export function ResourceHero({
  title,
  accent,
  children,
  search,
}: {
  title: string;
  accent: string;
  children: ReactNode;
  search?: {
    id: string;
    label: string;
    placeholder: string;
    phonePlaceholder?: string;
    /** The search currently applied to the list. */
    value: string;
    onSearch: (value: string) => void;
  };
}) {
  return (
    <PageHero
      eyebrow="The GrowXQ advantage"
      title={
        <>
          {title} <span className="text-accent">{accent}</span>
        </>
      }
      lede={children}
      search={
        search && (
          <HeroKeywordSearch
            id={search.id}
            label={search.label}
            placeholder={search.placeholder}
            phonePlaceholder={search.phonePlaceholder}
            query={search.value}
            onSearch={search.onSearch}
          />
        )
      }
    />
  );
}
