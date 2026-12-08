'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { MemberListItemDto } from '@shared/member';
import { Eyebrow } from '@/components/ui';
import { SearchBox } from '@/components/search/SearchBox';
import { HERO_SEARCH_CLASS } from '@/components/layout/PageHero';
import { usePhoneText } from '@/lib/hooks/usePhoneText';
import { ConsultationQuotaNote } from '@/components/consultations/ConsultationQuotaNote';

// Example searches under the search box; a tap runs it.
const SUGGESTED_SEARCHES = ['Transfer pricing', 'M&A tax', 'GST', 'IP & technology'];

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className="flex-none text-ink-3"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

// "Looking for consultation?" — the dark find-a-member prompt (member search, example searches,
// a few member faces, the viewer's requests left today). Shared by the dashboard's Outbox tab and the consultations page.
export function FindMemberBanner({ members = [] }: { members?: MemberListItemDto[] }) {
  const faces = members.filter((m) => m.photoUrl).slice(0, 4);
  // The full placeholder is cut off beside the button at phone widths.
  const placeholder = usePhoneText('Search by name, practice or location', 'Search members…');

  return (
    <div className="relative overflow-hidden rounded-card bg-ink p-6 text-bg sm:p-8 lg:p-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full"
        style={{
          background: 'radial-gradient(closest-side, color-mix(in oklab, var(--accent) 30%, transparent), transparent)',
        }}
      />
      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:gap-12">
        <div>
          <Eyebrow className="tracking-[0.18em]">CONSULTATIONS</Eyebrow>
          <h3 className="font-brand mt-4 text-heading">Looking for consultation?</h3>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/65">
            Connect with the right <strong className="font-semibold text-white">GrowXQ Member</strong> now. Ask a
            verified expert a question, or help a peer with theirs.
          </p>
        </div>
        <div className="min-w-0">
          <SearchBox
            scope="members"
            placeholder={placeholder}
            buttonLabel="Find a member"
            leading={<SearchIcon />}
            className={HERO_SEARCH_CLASS}
            suggestions={SUGGESTED_SEARCHES}
            suggestionClassName="min-h-[44px] rounded-full border border-white/20 px-4 text-sm text-white/85 transition-colors hover:border-accent hover:text-white sm:min-h-0 sm:py-2"
          />
          <div className="mt-5 flex items-center gap-3">
            {faces.length > 0 && (
              <span className="flex -space-x-2" aria-hidden="true">
                {faces.map((m) => (
                  <Image
                    key={m.id}
                    src={m.photoUrl as string}
                    unoptimized
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-full border-2 border-ink object-cover"
                  />
                ))}
              </span>
            )}
            <span className="text-sm text-white/65">
              Or{' '}
              <Link href="/members" className="font-medium text-accent hover:underline">
                browse all members →
              </Link>
            </span>
          </div>
          <ConsultationQuotaNote tone="dark" className="mt-4" />
        </div>
      </div>
    </div>
  );
}
