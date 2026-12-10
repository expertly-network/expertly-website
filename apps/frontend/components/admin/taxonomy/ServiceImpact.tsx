'use client';
import type { CategoryDto } from '@shared/category';
import type { ServiceUsageDto } from '@shared/service';
import { Select } from '@/components/ui';
import { memberPath } from '@/lib/routes';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Who uses this service": the members by name (each linking to their profile) plus other counts. */
export function ServiceUsageSummary({ usage }: { usage: ServiceUsageDto }) {
  const others = [
    usage.articleCount > 0 && plural(usage.articleCount, 'article', 'articles'),
    usage.applicationCount > 0 && plural(usage.applicationCount, 'membership application', 'membership applications'),
    usage.peerConnectCount > 0 && plural(usage.peerConnectCount, 'Peer Connect preference', 'Peer Connect preferences'),
    usage.consultationCount > 0 && plural(usage.consultationCount, 'consultation request', 'consultation requests'),
  ].filter((s): s is string => !!s);

  return (
    <div className="rounded-input border border-line bg-bg-alt/60 p-4">
      <p className="text-sm font-medium text-ink">
        {usage.memberCount > 0
          ? `${plural(usage.memberCount, 'member offers', 'members offer')} this service`
          : 'No members offer this service'}
      </p>
      {usage.members.length > 0 && (
        <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm">
          {usage.members.map((m) => (
            <li key={m.memberId}>
              <a
                href={memberPath(m.slug)}
                target="_blank"
                rel="noreferrer"
                className="text-ink-2 underline decoration-line-2 underline-offset-2 hover:text-ink"
              >
                {m.name || m.slug}
              </a>
            </li>
          ))}
          {usage.memberCount > usage.members.length && (
            <li className="text-ink-3">and {usage.memberCount - usage.members.length} more</li>
          )}
        </ul>
      )}
      {others.length > 0 && <p className="mt-2 text-xs text-ink-3">Also used by {others.join(', ')}.</p>}
    </div>
  );
}

/** Every active service except `excludeId`, grouped "Service line · Category". */
export function ReplacementSelect({
  categories,
  excludeId,
  value,
  onChange,
  label,
  error,
}: {
  categories: CategoryDto[];
  excludeId: string;
  value: string;
  onChange: (id: string) => void;
  label: string;
  error?: string;
}) {
  return (
    <Select
      id="taxonomy-replacement"
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
    >
      <option value="">Choose a service…</option>
      {categories
        .filter((c) => c.services.some((s) => s.isActive && s.id !== excludeId))
        .map((c) => (
          <optgroup key={c.id} label={`${c.serviceLineName} · ${c.name}`}>
            {c.services
              .filter((s) => s.isActive && s.id !== excludeId)
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </optgroup>
        ))}
    </Select>
  );
}

/** First active sibling in the same category — the most likely replacement. */
export function defaultReplacement(categories: CategoryDto[], categoryId: string, excludeId: string): string {
  const sibling = categories
    .find((c) => c.id === categoryId)
    ?.services.filter((s) => s.isActive && s.id !== excludeId)
    .sort((a, b) => a.sortOrder - b.sortOrder)[0];
  return sibling?.id ?? '';
}
