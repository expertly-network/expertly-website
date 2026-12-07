'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Button, Input } from '@/components/ui';
import { ConsultationRow } from '@/components/consultations/ConsultationRow';
import { ConsultationStats } from '@/components/consultations/ConsultationStats';
import { downloadTranscript } from '@/lib/consultations/transcript';
import { sortForInbox, summarizeConsultations, type ConsultationFilter } from '@/lib/consultations/summary';
import type { ConsultationRequestDto } from '@shared/consultation-request';

// Both sides of consultations — requests a member received, and requests the viewer sent — share
// one layout: stat strip (doubles as the status filter), search + export, then the inbox list.
// Only the received side mutates (a member deciding a request); the sent side is read-only here.
export function ConsultationInbox({
  side,
  initialRequests,
  viewerId,
  banner,
}: {
  side: 'received' | 'mine';
  initialRequests: ConsultationRequestDto[];
  viewerId: string;
  // Optional prompt (the find-a-member banner): inside the empty-state box, else under the list.
  banner?: ReactNode;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [filter, setFilter] = useState<ConsultationFilter>('all');
  const [query, setQuery] = useState('');

  const summary = useMemo(() => summarizeConsultations(requests), [requests]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = requests.filter((r) => {
      if (filter !== 'all' && r.status !== filter) return false;
      if (!q) return true;
      const name = side === 'received' ? r.requesterName : (r.memberName ?? '');
      const firm = side === 'received' ? r.requesterFirmName : r.memberFirmName;
      return name.toLowerCase().includes(q) || (firm ?? '').toLowerCase().includes(q);
    });
    return sortForInbox(pool);
  }, [requests, filter, query, side]);

  function handleStatusChange(id: string, status: 'completed' | 'declined', responseMessage: string) {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status, responseMessage } : r)));
  }

  const searchLabel = side === 'received' ? 'Search by name or firm…' : 'Search by member or firm…';

  return (
    <div className="flex flex-col gap-6">
      <ConsultationStats summary={summary} side={side} active={filter} onSelect={setFilter} />

      {requests.length === 0 ? (
        <div
          className={`flex flex-col rounded-panel border border-dashed border-line-2 ${banner ? 'gap-6 p-3 pt-10 sm:p-4 sm:pt-12' : 'items-center gap-4 px-6 py-16'}`}
        >
          <p className="text-center text-sm text-ink-3">
            {side === 'received' ? 'No consultation requests yet.' : 'You haven’t requested a consultation yet.'}
          </p>
          {banner ??
            (side === 'mine' && (
              <Button href="/members" className="self-center">
                Browse Members
              </Button>
            ))}
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Input
              label=""
              aria-label={searchLabel}
              placeholder={searchLabel}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full sm:w-72"
            />
            <Button variant="secondary" size="sm" onClick={() => downloadTranscript(requests, side)}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                <path d="M7 10l5 5 5-5" />
                <path d="M12 15V3" />
              </svg>
              Export transcript
            </Button>
          </div>

          {visible.length === 0 ? (
            <p className="py-16 text-center text-sm text-ink-3">
              No requests match this view. Try a different status filter or clear the search.
            </p>
          ) : (
            // Full-bleed divided list on phones (no card-in-card); a framed panel from `sm`.
            <ul className="-mx-5 divide-y divide-line border-y border-line bg-bg-card sm:mx-0 sm:overflow-hidden sm:rounded-panel sm:border">
              {visible.map((request) =>
                side === 'received' ? (
                  <ConsultationRow
                    key={request.id}
                    variant="received"
                    request={request}
                    viewerId={viewerId}
                    onStatusChange={handleStatusChange}
                  />
                ) : (
                  <ConsultationRow key={request.id} variant="mine" request={request} viewerId={viewerId} />
                )
              )}
            </ul>
          )}
          {banner}
        </>
      )}
    </div>
  );
}
