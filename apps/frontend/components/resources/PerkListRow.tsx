'use client';
import type { PerkDto } from '@shared/resource';
import { Badge } from '@/components/ui';
import { ResourceImage } from './ResourceImage';
import { ArrowCue, CompareToggle } from './PerkCard';

// One product in the Tools page's full catalogue (sm and up; phones use CompactRow). A dense row
// rather than a card, so hundreds of products stay scannable: logo, name + tagline, categories,
// offer status and the "view details" cue. The whole row opens the details drawer.
export function PerkListRow({
  perk,
  categories,
  status,
  onOpen,
  compare,
}: {
  perk: PerkDto;
  categories: string[];
  status: string | null;
  onOpen: () => void;
  compare?: { compared: string[]; onToggle: (id: string, on: boolean) => void };
}) {
  return (
    <li className="flex items-center gap-3 border-b border-line last:border-b-0">
      <button onClick={onOpen} className="group flex min-w-0 flex-1 items-center gap-4 py-4 text-left">
        <span className="flex h-12 w-12 flex-none items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-1.5">
          <ResourceImage
            src={perk.logoUrl}
            alt=""
            width={48}
            height={48}
            className="h-full w-full rounded-lg object-contain"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-ink group-hover:text-accent">{perk.name}</span>
            {perk.isFeatured && <Badge variant="surface">GrowXQ pick</Badge>}
          </span>
          <span className="mt-0.5 line-clamp-1 text-sm text-ink-3">{perk.tagline}</span>
          {categories.length > 0 && (
            <span className="mt-2 flex flex-wrap gap-1.5 lg:hidden">
              {categories.map((c) => (
                <Badge key={c}>{c}</Badge>
              ))}
            </span>
          )}
        </span>
        <span className="hidden w-[240px] flex-none flex-wrap justify-end gap-1.5 lg:flex">
          {categories.map((c) => (
            <Badge key={c}>{c}</Badge>
          ))}
        </span>
        <span className="hidden w-[150px] flex-none justify-end md:flex">
          <Badge variant={perk.canRedeem ? 'brand' : 'neutral'} className="text-right leading-tight">
            {status}
          </Badge>
        </span>
        <ArrowCue />
        <span className="sr-only">View details</span>
      </button>
      {compare && <CompareToggle perk={perk} compared={compare.compared} onToggle={compare.onToggle} />}
    </li>
  );
}
