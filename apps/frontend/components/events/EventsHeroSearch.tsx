'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  HERO_SEARCH_BUTTON_CLASS,
  HERO_SEARCH_CLASS,
  HERO_SEARCH_INPUT_CLASS,
  HeroSearchDot,
} from '@/components/layout/PageHero';
import { usePhoneText } from '@/lib/hooks/usePhoneText';

// Keyword search that filters the events list below straight away (?q=, GET /v1/events?q=).
export function EventsHeroSearch({ initialQuery = '' }: { initialQuery?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [text, setText] = useState(initialQuery);
  // The full example is cut off beside the Find button at phone widths.
  const placeholder = usePhoneText('Search events, e.g. GST, transfer pricing, Singapore…', 'Search events, e.g. GST…');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    router.push(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname, { scroll: false });
  }

  return (
    <form onSubmit={submit} role="search" className={HERO_SEARCH_CLASS}>
      <HeroSearchDot />
      <label htmlFor="events-search" className="sr-only">
        Search events
      </label>
      <input
        id="events-search"
        type="search"
        enterKeyHint="search"
        maxLength={200}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        className={HERO_SEARCH_INPUT_CLASS}
      />
      <button type="submit" className={HERO_SEARCH_BUTTON_CLASS}>
        Find →
      </button>
    </form>
  );
}
