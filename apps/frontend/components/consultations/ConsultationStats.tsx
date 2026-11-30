import type { ConsultationFilter, ConsultationSummary } from '@/lib/consultations/summary';
import { CONSULTATION_STATUS } from '@/lib/consultations/status';
import type { ConsultationStatus } from '@shared/consultation-request';

// One divided panel instead of four separate tiles: neutral numbers, a status dot on the label,
// and a quiet supporting figure underneath. Each cell is also the status filter for the list
// below (aria-pressed), so the page doesn't show the same four categories twice. A thin split
// bar under the panel shows the pending / completed / declined mix at a glance.
export function ConsultationStats({
  summary,
  side,
  active,
  onSelect,
}: {
  summary: ConsultationSummary;
  side: 'received' | 'mine';
  active: ConsultationFilter;
  onSelect: (filter: ConsultationFilter) => void;
}) {
  const { total, pending, completed, declined, replyRate, declineShare, avgRating } = summary;
  const cells: { key: ConsultationFilter; label: string; value: number; hint: string }[] = [
    { key: 'all', label: 'All', value: total, hint: replyRate === null ? 'No requests yet' : `${replyRate}% replied` },
    {
      key: 'pending',
      label: 'Pending',
      value: pending,
      hint: pending === 0 ? 'All caught up' : side === 'received' ? 'Needs reply' : 'Awaiting reply',
    },
    {
      key: 'completed',
      label: 'Completed',
      value: completed,
      hint: avgRating === null ? 'Not yet rated' : `★ ${avgRating.toFixed(1)} avg rating`,
    },
    {
      key: 'declined',
      label: 'Declined',
      value: declined,
      hint: declineShare === null ? '—' : `${declineShare}% of all`,
    },
  ];

  const segments = (['pending', 'completed', 'declined'] as ConsultationStatus[]).filter((s) => summary[s] > 0);

  return (
    <div>
      <div
        role="group"
        aria-label="Consultation statistics"
        className="grid grid-cols-2 overflow-hidden rounded-panel border border-line bg-bg-card lg:grid-cols-4"
      >
        {cells.map((cell, i) => {
          const selected = active === cell.key;
          const dot = cell.key === 'all' ? null : CONSULTATION_STATUS[cell.key].dot;
          return (
            <button
              key={cell.key}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(cell.key)}
              className={`group relative flex min-w-0 flex-col items-start gap-1 border-line p-4 text-left transition-colors sm:p-5 ${
                i % 2 === 1 ? 'border-l' : ''
              } ${i >= 2 ? 'border-t lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''} ${
                selected ? 'bg-bg-alt' : 'hover:bg-bg-alt/60'
              }`}
            >
              {selected && <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-ink" />}
              <span className="flex items-center gap-2 text-caption font-medium text-ink-3">
                {dot && <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
                {cell.label}
              </span>
              <span className="text-stat leading-none tabular-nums text-ink">{cell.value}</span>
              <span className="text-caption text-ink-4">{cell.hint}</span>
            </button>
          );
        })}
      </div>

      {segments.length > 0 && (
        <div aria-hidden="true" className="mt-3 flex h-1 gap-0.5 overflow-hidden rounded-full">
          {segments.map((s) => (
            <span
              key={s}
              className={`h-full rounded-full ${CONSULTATION_STATUS[s].dot}`}
              style={{ flexGrow: summary[s], flexBasis: 0 }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
