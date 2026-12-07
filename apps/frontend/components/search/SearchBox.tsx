'use client';

import { useState, type ReactNode, type Ref } from 'react';
import { SearchModal } from '@/components/home/SearchModal';
import type { SearchScope } from '@shared/search';
import { HERO_SEARCH_BUTTON_CLASS, HERO_SEARCH_INPUT_CLASS } from '@/components/layout/PageHero';

const MAX_QUERY_LENGTH = 500;

// An inline AI-search input: the user types in place, and only Enter / the button opens the
// SearchModal, which runs the typed question straight away (POST /v1/search). Clicking the box
// never opens the modal. Used by the home page panel and the articles / events hero bars.
export function SearchBox({
  scope = 'all',
  placeholder,
  buttonLabel = 'Find →',
  leading,
  inputRef,
  demo = false,
  onTextChange,
  suggestions,
  suggestionClassName = '',
  className = '',
}: {
  scope?: SearchScope;
  placeholder: string;
  buttonLabel?: string;
  /** Icon / dot shown before the input. */
  leading?: ReactNode;
  /** Lets a parent focus the input (e.g. a "Try GrowXQ" button). */
  inputRef?: Ref<HTMLInputElement>;
  /** A sample search is playing in the placeholder: show it as typed text with a live-looking button. */
  demo?: boolean;
  /** Notified of every edit, e.g. so a parent can tell whether the visitor has typed anything. */
  onTextChange?: (text: string) => void;
  /** One-tap example searches under the box; each runs straight away, like typing it and pressing Enter. */
  suggestions?: string[];
  /** Styles each suggestion chip (the caller knows whether it sits on a light or dark surface). */
  suggestionClassName?: string;
  className?: string;
}) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState('');
  const canSubmit = text.trim().length > 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    run(text.trim());
  }

  function run(query: string) {
    setSubmitted(query);
    setOpen(true);
  }

  return (
    <>
      {/* The input is borderless (outline-none); the caller's `className` styles the container and
          must give it a focus-within treatment so keyboard focus stays visible. */}
      <form onSubmit={submit} role="search" className={`flex w-full items-center gap-3 ${className}`}>
        {leading}
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onTextChange?.(e.target.value);
          }}
          type="search"
          enterKeyHint="search"
          maxLength={MAX_QUERY_LENGTH}
          placeholder={placeholder}
          aria-label="Search GrowXQ"
          className={`${HERO_SEARCH_INPUT_CLASS} ${demo ? 'placeholder:text-ink' : ''}`}
        />
        <button
          type="submit"
          disabled={!canSubmit}
          className={`${HERO_SEARCH_BUTTON_CLASS} ${demo ? 'disabled:cursor-default disabled:opacity-100' : ''}`}
        >
          {buttonLabel}
        </button>
      </form>
      {suggestions?.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {suggestions.map((query) => (
            <button key={query} type="button" onClick={() => run(query)} className={suggestionClassName}>
              {query}
            </button>
          ))}
        </div>
      ) : null}

      <SearchModal open={open} onClose={() => setOpen(false)} initialQuery={submitted} scope={scope} />
    </>
  );
}
