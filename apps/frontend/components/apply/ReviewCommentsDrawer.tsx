'use client';

import { useState } from 'react';
import { Badge, Button, SideDrawer } from '@/components/ui';
import { formatDateTime } from '@/lib/dates';
import type { ApplicationReviewCommentDto } from '@shared/membership-application';

export function ReviewCommentsDrawer({ comments = [] }: { comments?: ApplicationReviewCommentDto[] }) {
  const [open, setOpen] = useState(false);
  // The API returns history in recording order. Reverse each group to show the newest first.
  const newestFirst = [...comments].reverse();
  const orderedComments = [
    ...newestFirst.filter((entry) => entry.status === 'open'),
    ...newestFirst.filter((entry) => entry.status === 'resolved'),
  ];

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className="shrink-0 px-3 sm:px-4"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5 text-warn"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-4A8.5 8.5 0 1 1 21 11.5Z" />
        </svg>
        Review comments
      </Button>
      {open && (
        <SideDrawer label="Review comments" onClose={() => setOpen(false)}>
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-7">
            <h2 className="self-center text-title text-ink">Review comments</h2>
            <Button variant="ghost" size="icon" aria-label="Close review comments" onClick={() => setOpen(false)}>
              <span aria-hidden="true" className="text-xl">
                ×
              </span>
            </Button>
          </div>
          <div className="space-y-3 px-5 py-6 sm:px-7">
            {orderedComments.length === 0 && <p className="text-sm text-ink-3">No reviewer comments are available.</p>}
            {orderedComments.map(({ comment, status, requestedAt, resolvedAt }, index) => (
              <article key={index} className="rounded-xl border border-line bg-bg-alt p-4">
                <header className="mb-3 flex items-start justify-between gap-3">
                  <div className="space-y-1 text-xs leading-relaxed text-ink-3">
                    {requestedAt && (
                      <div>
                        Requested <time dateTime={requestedAt}>{formatDateTime(requestedAt)}</time>
                      </div>
                    )}
                    {resolvedAt && (
                      <div>
                        Resolved <time dateTime={resolvedAt}>{formatDateTime(resolvedAt)}</time>
                      </div>
                    )}
                  </div>
                  <Badge variant={status === 'open' ? 'warning' : 'success'} className="shrink-0">
                    {status === 'open' ? 'Open' : 'Resolved'}
                  </Badge>
                </header>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-2">{comment}</p>
              </article>
            ))}
          </div>
        </SideDrawer>
      )}
    </>
  );
}
