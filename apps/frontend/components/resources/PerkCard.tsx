'use client';
import type { PerkDto } from '@shared/resource';
import { Badge } from '@/components/ui';
import { ResourceImage } from './ResourceImage';

export function ArrowCue({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-9 w-9 flex-none items-center justify-center rounded-full border border-line text-ink-2 transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-bg ${className}`}
    >
      <svg
        viewBox="0 0 16 16"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 11 11 5M6 5h5v5" />
      </svg>
    </span>
  );
}

/** Opt-in "Compare" checkbox (signed-in viewers, up to three tools). */
export function CompareToggle({
  perk,
  compared,
  onToggle,
  className = '',
}: {
  perk: PerkDto;
  compared: string[];
  onToggle: (id: string, on: boolean) => void;
  className?: string;
}) {
  return (
    <label
      className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-full text-xs font-medium text-ink-2 ${className}`}
    >
      <input
        type="checkbox"
        checked={compared.includes(perk.id)}
        disabled={compared.length >= 3 && !compared.includes(perk.id)}
        onChange={(e) => onToggle(perk.id, e.target.checked)}
        className="h-4 w-4 accent-accent"
        aria-label={`Compare ${perk.name}`}
      />
      Compare
    </label>
  );
}

// The Tools page's product card (cover, overlapping logo, name, tagline, offer status). Used for
// the "GrowXQ products" section; the full catalogue is a dense list (PerkListRow) instead.
export function PerkCard({
  perk,
  eyebrow,
  status,
  onOpen,
  compare,
  className = '',
}: {
  perk: PerkDto;
  eyebrow: string;
  status: string | null;
  onOpen: () => void;
  compare?: { compared: string[]; onToggle: (id: string, on: boolean) => void };
  className?: string;
}) {
  return (
    <article
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-bg-card ${className}`}
    >
      <button onClick={onOpen} className="group flex flex-1 flex-col text-left">
        <div className="relative">
          <ResourceImage src={perk.coverImageUrl} className="aspect-[16/8] w-full object-cover" />
          <span className="absolute bottom-3 left-4 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-2">
            <ResourceImage src={perk.logoUrl} width={48} height={48} className="h-full w-full object-contain" />
          </span>
          {perk.isFeatured && (
            <span className="absolute right-3 top-3">
              <Badge variant="surface">GrowXQ pick</Badge>
            </span>
          )}
        </div>
        <div className="grid flex-1 grid-cols-[minmax(0,1fr)_auto] gap-4 px-5 pb-5 pt-4">
          <div className="min-w-0">
            <p className="text-xs text-ink-3">{eyebrow}</p>
            <h3 className="mt-1 text-title group-hover:text-accent">{perk.name}</h3>
            <p className="mt-2 line-clamp-2 text-sm text-ink-3">{perk.tagline}</p>
          </div>
          {/* Offer status top right, the "view details" arrow bottom right: the whole card opens
              the drawer, so the arrow only signals it. */}
          <div className="flex max-w-[132px] flex-col items-end justify-between gap-3">
            <Badge variant={perk.canRedeem ? 'brand' : 'neutral'} className="text-right leading-tight">
              {status}
            </Badge>
            <ArrowCue />
          </div>
        </div>
        <span className="sr-only">View details</span>
      </button>
      {compare && (
        <CompareToggle
          perk={perk}
          compared={compare.compared}
          onToggle={compare.onToggle}
          className="absolute left-3 top-3 bg-bg-card/95 px-3 shadow-panel"
        />
      )}
    </article>
  );
}
