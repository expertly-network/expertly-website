'use client';

import Link from 'next/link';
import type { Channel } from '@/components/home/verticals-data';
import { openSearch } from '@/lib/search/open-search';

// "Delivered through" pills under a benefit on /membership: the light-page counterpart of the
// homepage dial's channel pills, fed by the same channel data (components/home/verticals-data.ts).
// Live channels come first and link to their page (AI search opens the search modal); channels not
// built yet are dashed, muted, marked "soon" and never linked. Homepage anchors (#newsletter) point
// back to the homepage.

const PILL = 'inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-sm';

export function BenefitChannels({ channels }: { channels: readonly Channel[] }) {
  const ordered = [...channels.filter((c) => !c.soon), ...channels.filter((c) => c.soon)];
  return (
    <div className="mt-7">
      <p className="text-mono-label text-ink-4">Delivered through</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {ordered.map((c) => {
          const dot = (
            <span
              aria-hidden="true"
              className={`size-1.5 flex-none rounded-full ${c.soon ? 'border border-ink-4' : 'bg-accent'}`}
            />
          );
          if (c.soon) {
            return (
              <li key={c.name} className={`${PILL} border-dashed border-line-2 text-ink-4`}>
                {dot}
                {c.name}
                <span className="text-ink-4/70">· soon</span>
              </li>
            );
          }
          const live = `${PILL} border-line bg-bg-card text-ink-2 transition-colors hover:border-accent hover:text-ink`;
          return (
            <li key={c.name}>
              {c.action === 'search' ? (
                <button type="button" onClick={() => openSearch()} className={live}>
                  {dot}
                  {c.name}
                </button>
              ) : c.href ? (
                <Link href={c.href.startsWith('#') ? `/${c.href}` : c.href} className={live}>
                  {dot}
                  {c.name}
                </Link>
              ) : (
                <span className={live}>
                  {dot}
                  {c.name}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
