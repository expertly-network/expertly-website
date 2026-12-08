'use client';

import { usePathname, useRouter } from 'next/navigation';
import { HeroKeywordSearch } from '@/components/search/HeroKeywordSearch';

// Keyword search that filters the events list below straight away (?q=, GET /v1/events?q=).
export function EventsHeroSearch({ initialQuery = '' }: { initialQuery?: string }) {
  const router = useRouter();
  const pathname = usePathname();

  function search(q: string) {
    router.push(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname, { scroll: false });
  }

  return (
    <HeroKeywordSearch
      id="events-search"
      label="Search events"
      placeholder="Search events, e.g. GST, transfer pricing, Singapore…"
      phonePlaceholder="Search events, e.g. GST…"
      query={initialQuery}
      onSearch={search}
      aiScope="events"
    />
  );
}
