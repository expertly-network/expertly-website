'use client';

import { useState } from 'react';
import { SegmentedTabs, type SegmentedTab } from '@/components/ui';
import type { FaqEntry } from '@/lib/faq';

type Audience = 'membership' | 'clients';

const AUDIENCE_TABS: readonly SegmentedTab<Audience>[] = [
  { key: 'membership', label: 'For members', shortLabel: 'Members' },
  { key: 'clients', label: 'For users & clients', shortLabel: 'Users' },
];

// One FAQ group at a time behind the same segmented control the Events / Courses page uses.
export function Faq({ membership, clients }: { membership: readonly FaqEntry[]; clients: readonly FaqEntry[] }) {
  const [audience, setAudience] = useState<Audience>('membership');

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-stretch sm:items-center">
      <SegmentedTabs label="Question topics" tabs={AUDIENCE_TABS} value={audience} onChange={setAudience} />
      {/* Both groups stay in the HTML (the inactive one `hidden`), so every question and answer is
          readable by search and AI crawlers and matches the FAQPage structured data on the page. */}
      <div role="tabpanel" className="mt-6 w-full text-left sm:mt-8">
        <div hidden={audience !== 'membership'}>
          <FaqGroup title="Joining & membership" items={membership} />
        </div>
        <div hidden={audience !== 'clients'}>
          <FaqGroup title="For clients & users" items={clients} />
        </div>
      </div>
    </div>
  );
}

export function FaqGroup({ title, items }: { title: string; items: readonly FaqEntry[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-mono-label text-accent">{title}</h3>
      {items.map((item, i) => {
        const open = openIndex === i;
        const panelId = `faq-panel-${title}-${i}`.replace(/\s+/g, '-');
        return (
          <div key={item.q} className="border-b border-line pb-3">
            <button
              type="button"
              onClick={() => setOpenIndex(open ? null : i)}
              className="flex w-full items-center justify-between gap-4 min-h-11 py-2 text-left text-base sm:text-title font-medium text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              aria-expanded={open}
              aria-controls={panelId}
            >
              <span>{item.q}</span>
              <span aria-hidden="true" className="flex-none text-ink-3">
                {open ? '−' : '+'}
              </span>
            </button>
            {/* Always rendered, collapsed with `hidden`: the answer is in the page for crawlers. */}
            <p id={panelId} hidden={!open} className="mt-1 text-base leading-relaxed text-ink-3">
              {item.a}
            </p>
          </div>
        );
      })}
    </div>
  );
}
