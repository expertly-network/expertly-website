import { Card, Button } from '@/components/ui';
import { isFullyVerified } from '@/lib/members/fully-verified';
import { displayHost, formatRateParts } from '@/lib/members/format';
import { ExternalLink } from '@/components/shared/ExternalLink';
import { computeCompletionPct } from '@/lib/members/completion';
import { AvailabilityControl } from '@/components/members/AvailabilityControl';
import type { MemberDto } from '@shared/member';

// `.mp-sidebar-label`
const LABEL = 'font-mono text-[10px] max-sm:text-[11px] font-semibold text-ink-3';

export function ProfileSidebar({
  member,
  isOwnProfile,
  onRequestConsultation,
}: {
  member: MemberDto;
  isOwnProfile: boolean;
  onRequestConsultation: () => void;
}) {
  const pct = isOwnProfile ? computeCompletionPct(member) : null;
  const rate = formatRateParts(member.rateMinCents, member.rateMaxCents, member.rateCurrency);

  return (
    // `.mp-sidebar` (288px in the prototype, 320px here to match the other sidebars), sticky; stacks full-width under the tabs below 1024px.
    <aside className="sticky top-24 flex w-[320px] flex-none flex-col gap-4 max-[1023px]:static max-[1023px]:w-full max-[720px]:px-4">
      {isOwnProfile && pct !== null && (
        <Card padding="sm" className="shadow-[0_2px_10px_rgba(0,0,0,0.06)]">
          <div className="flex items-center justify-between">
            <span className={LABEL}>Profile completeness</span>
            <span className="font-mono text-caption font-bold text-accent">{pct}%</span>
          </div>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-bg-alt">
            <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-ink-4">
            Your changes go live straight away; the GrowXQ team verifies them afterwards.
          </p>
        </Card>
      )}

      {/* Visitors below 1024px get the fee + Request Consultation from the sticky MobileCtaBar, the
          availability note in the header and the firm website in the Contact tab, so this card
          isn't repeated under every tab. Members viewing their own profile keep it: it holds their
          availability controls. */}
      <Card
        padding="sm"
        className={`shadow-[0_2px_10px_rgba(0,0,0,0.06)] ${isOwnProfile ? '' : 'max-[1023px]:hidden'}`}
      >
        <div className={`${LABEL} mb-1`}>Consultation Fee</div>
        {/* `.mp-fee-main` / `.mp-fee-max` / `.mp-fee-hr` */}
        {/* One size and weight for the whole range — min and max read as a single quote. */}
        <div className="mb-4 text-title font-semibold text-ink">
          {rate ? (
            <>
              {rate.min}
              {rate.max && <> – {rate.max}</>}
              <span className="text-caption font-normal text-ink-3"> / hr</span>
            </>
          ) : (
            'Rate on request'
          )}
        </div>
        {/* Set by the member themselves (PATCH /members/:id) — not online presence. */}
        {isOwnProfile ? (
          <AvailabilityControl member={member} />
        ) : (
          <>
            <div
              className={`mb-2 flex items-center gap-1.5 text-caption font-medium ${
                member.isAvailable ? 'text-accent' : 'text-ink-3'
              }`}
            >
              <span className={`h-2 w-2 flex-none rounded-full ${member.isAvailable ? 'bg-accent' : 'bg-ink-4'}`} />
              {member.isAvailable ? 'Available for consultations' : 'Currently unavailable'}
            </div>
            {member.availabilityNotes && (
              <p className="mb-4 text-caption leading-relaxed text-ink-3">{member.availabilityNotes}</p>
            )}
          </>
        )}
        {!isOwnProfile && (
          <Button onClick={onRequestConsultation} fullWidth className="font-mono font-semibold">
            Request Consultation
          </Button>
        )}
        {member.website && (
          // `.mp-firm-link`
          <ExternalLink
            url={member.website}
            className="mt-3 flex w-full items-center gap-1.5 border-t border-line pt-3 text-caption text-ink-2 hover:underline"
          >
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="flex-none">
              <path
                d="M6 3H3a1 1 0 00-1 1v9a1 1 0 001 1h9a1 1 0 001-1v-3"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M9 2h5v5M14 2L8 8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="flex-none">Company website</span>
            <span className="min-w-0 truncate text-ink-4">· {displayHost(member.website)}</span>
          </ExternalLink>
        )}
      </Card>

      {isFullyVerified(member) && (
        // `.mp-verified-card`
        <Card padding="sm" className="relative overflow-hidden bg-ink">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[color-mix(in_oklab,var(--accent)_18%,transparent)]"
          />
          <div className="relative mb-2.5 flex items-center gap-2">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 2l2.4 5H20l-4.5 3.5 1.7 5.5L12 13l-5.2 3 1.7-5.5L4 7h5.6L12 2z" fill="var(--accent)" />
              <path
                d="M9 12l2 2 4-4"
                className="stroke-white"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-mono text-[10.5px] font-bold text-white/90">GrowXQ Verified</span>
          </div>
          <p className="relative text-sm leading-[1.55] text-white/60">
            {member.name}&apos;s identity and credentials have been verified by the GrowXQ team.
          </p>
        </Card>
      )}
    </aside>
  );
}
