'use client';

import type { ReactNode } from 'react';
import { useUrlTab } from '@/lib/hooks/useUrlTab';
import { ConsultationInbox } from '@/components/consultations/ConsultationInbox';
import type { ConsultationRequestDto } from '@shared/consultation-request';

const TABS = [
  { key: 'received', label: 'Received' },
  { key: 'mine', label: 'My Requests' },
] as const;
type Tab = (typeof TABS)[number]['key'];
const TAB_KEYS = TABS.map((t) => t.key);

// Members both receive requests (as the expert) and can send them (to other members), so they
// get both tabs. A client/admin only ever sends requests, so the "Received" tab never applies.
export function ConsultationsTabs({
  isMember,
  received,
  mine,
  viewerId,
  banner,
}: {
  isMember: boolean;
  received: ConsultationRequestDto[];
  mine: ConsultationRequestDto[];
  viewerId: string;
  banner?: ReactNode;
}) {
  const [active, setActive] = useUrlTab<Tab>(TAB_KEYS, 'received');

  if (!isMember) {
    return <ConsultationInbox side="mine" initialRequests={mine} viewerId={viewerId} banner={banner} />;
  }

  const counts: Record<Tab, number> = { received: received.length, mine: mine.length };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Consultation requests"
        className="mb-6 inline-flex w-full rounded-input bg-bg-alt p-1 sm:w-auto"
      >
        {TABS.map((tab) => {
          const selected = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(tab.key)}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors sm:min-h-9 sm:flex-none ${
                selected ? 'bg-bg-card text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-ink-3 hover:text-ink'
              }`}
            >
              {tab.label}
              <span className={`text-caption tabular-nums ${selected ? 'text-ink-3' : 'text-ink-4'}`}>
                {counts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Keyed so each tab keeps its own filter/search state fresh when switching. */}
      <div role="tabpanel">
        {active === 'received' ? (
          <ConsultationInbox
            key="received"
            side="received"
            initialRequests={received}
            viewerId={viewerId}
            banner={banner}
          />
        ) : (
          <ConsultationInbox key="mine" side="mine" initialRequests={mine} viewerId={viewerId} banner={banner} />
        )}
      </div>
    </div>
  );
}
