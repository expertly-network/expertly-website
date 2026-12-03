import type { ReactNode } from 'react';
import { articleEditedAt } from '@/lib/articles/format';
import { formatDateTime, formatTimeAgo } from '@/lib/dates';

// "Edited 2 days ago" for an article changed after it was first saved; nothing otherwise. The exact
// time is in the tooltip. `separator` (e.g. " · ") is rendered in front only when the stamp shows,
// so an inline byline never ends on a dangling dot. The relative text depends on the clock, so a
// server/client minute boundary can differ: suppressHydrationWarning keeps that from erroring.
export function EditedStamp({
  article,
  separator,
  className,
}: {
  article: { createdAt: string; updatedAt: string };
  separator?: ReactNode;
  className?: string;
}) {
  const editedAt = articleEditedAt(article);
  if (!editedAt) return null;
  return (
    <>
      {separator}
      <time dateTime={editedAt} title={formatDateTime(editedAt)} className={className} suppressHydrationWarning>
        Edited {formatTimeAgo(editedAt)}
      </time>
    </>
  );
}
