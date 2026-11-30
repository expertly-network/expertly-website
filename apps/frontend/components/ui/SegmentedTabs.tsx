'use client';

import type { ReactNode } from 'react';

export interface SegmentedTab<K extends string> {
  key: K;
  label: string;
  /** Shorter label for phones, swapped in CSS (no hydration flash). */
  shortLabel?: string;
  icon?: ReactNode;
}

// Two or three top-level views of one page (e.g. Events / Courses & certificates): pills in a
// tinted track, the active one filled in ink, so it reads as "pick one" at a glance — unlike an
// underline tab row, which is easy to miss. Full width on phones, sized to content from `sm`.
export function SegmentedTabs<K extends string>({
  tabs,
  value,
  onChange,
  label,
  className = '',
}: {
  tabs: readonly SegmentedTab<K>[];
  value: K;
  onChange: (key: K) => void;
  /** Accessible name for the tab list. */
  label: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`grid auto-cols-fr grid-flow-col gap-1 rounded-full border border-line bg-bg-alt p-1 sm:inline-grid ${className}`.trim()}
    >
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className={`flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium transition-colors ${
              active ? 'bg-ink text-bg shadow-panel' : 'text-ink-3 hover:bg-bg-card hover:text-ink'
            }`}
          >
            {t.icon && (
              <span aria-hidden="true" className={active ? 'text-accent' : 'text-ink-4'}>
                {t.icon}
              </span>
            )}
            {t.shortLabel ? (
              <>
                <span className="sm:hidden">{t.shortLabel}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </>
            ) : (
              t.label
            )}
          </button>
        );
      })}
    </div>
  );
}
