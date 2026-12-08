'use client';

import { useEffect, useState } from 'react';
import { SearchModal } from '@/components/home/SearchModal';
import {
  HERO_SEARCH_BUTTON_CLASS,
  HERO_SEARCH_CLASS,
  HERO_SEARCH_INPUT_CLASS,
  HeroSearchDot,
} from '@/components/layout/PageHero';
import { usePhoneText } from '@/lib/hooks/usePhoneText';
import type { SearchScope } from '@shared/search';

// What the AI line promises to find, per section.
const AI_TARGET: Record<SearchScope, string> = {
  all: 'experts, articles and events',
  members: 'experts',
  articles: 'articles',
  events: 'events',
};

// The longest keyword query the list endpoints accept (GET /v1/events, /v1/articles, /v1/members).
const MAX_KEYWORD_LENGTH = 200;

// The one search box in every browse-page hero (Members, Events, Library, Technology, Tools): a plain
// keyword filter for the list below, run only on Enter or the Find button, never per keystroke.
// The page decides what a search does (`onSearch`: usually a ?q= URL change, or local state when
// the whole list is already loaded). With `aiScope`, a line under the box opens AI search over
// that section, carrying over whatever was typed.
export function HeroKeywordSearch({
  id,
  label,
  placeholder,
  phonePlaceholder,
  query,
  onSearch,
  aiScope,
}: {
  id: string;
  /** Screen-reader label for the input. */
  label: string;
  placeholder: string;
  /** Shorter placeholder below 640px, where the full one is cut off beside the Find button. */
  phonePlaceholder?: string;
  /** The search currently applied to the list; the box follows it when it changes elsewhere. */
  query: string;
  /** Called with the trimmed text ('' clears the search). */
  onSearch: (query: string) => void;
  /** Shows "Try AI search" under the box, scoped to this section. */
  aiScope?: SearchScope;
}) {
  const [text, setText] = useState(query);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiQuery, setAiQuery] = useState('');
  const shownPlaceholder = usePhoneText(placeholder, phonePlaceholder ?? placeholder);

  // The applied query is the source of truth: when it changes elsewhere (e.g. "Reset filters"
  // clears it), the box follows instead of keeping stale text.
  useEffect(() => {
    setText(query);
  }, [query]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onSearch(text.trim());
  }

  function openAi() {
    setAiQuery(text.trim());
    setAiOpen(true);
  }

  return (
    <>
      <form onSubmit={submit} role="search" className={HERO_SEARCH_CLASS}>
        <HeroSearchDot />
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          type="search"
          enterKeyHint="search"
          maxLength={MAX_KEYWORD_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={shownPlaceholder}
          className={HERO_SEARCH_INPUT_CLASS}
        />
        <button type="submit" className={HERO_SEARCH_BUTTON_CLASS}>
          Find →
        </button>
      </form>
      {aiScope && (
        <>
          {/* Sits in the hero's bottom padding (negative bottom margin) so the hero grows only a
              little. An invisible ::before layer stretches the link's tap target to 44px without
              spreading the lines apart. The explanation is secondary copy, so phones show only the question + link. */}
          <p className="-mb-4 mt-3 pl-1 text-sm leading-relaxed text-white/65 sm:-mb-8">
            Not sure what to search for?{' '}
            <span className="hidden sm:inline">
              Describe what you need in your own words and GrowXQ AI Search will find the right {AI_TARGET[aiScope]} for
              you.{' '}
            </span>
            <button
              type="button"
              onClick={openAi}
              className="relative whitespace-nowrap rounded-sm font-medium before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] text-accent transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Try GrowXQ AI Search →
            </button>
          </p>
          <SearchModal open={aiOpen} onClose={() => setAiOpen(false)} initialQuery={aiQuery} scope={aiScope} />
        </>
      )}
    </>
  );
}
