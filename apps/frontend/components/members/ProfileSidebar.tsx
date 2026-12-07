import { Card, Button } from '@/components/ui';
import { isFullyVerified } from '@/lib/members/fully-verified';
import { displayHost } from '@/lib/members/format';
import { engagementTermsNote } from '@/lib/members/engagement-terms';
import { profileSummaryRows, type ProfileSummaryTab } from '@/lib/members/profile-summary';
import { PROFILE_TABS_ID } from '@/components/members/ProfileTabs';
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
  onOpenTab,
}: {
  member: MemberDto;
  isOwnProfile: boolean;
  onRequestConsultation: () => void;
  onOpenTab: (tab: ProfileSummaryTab) => void;
}) {
  const pct = isOwnProfile ? computeCompletionPct(member) : null;
  const firstName = member.name.split(' ')[0];
  const summary = profileSummaryRows(member);

  function openTab(tab: ProfileSummaryTab) {
    onOpenTab(tab);
    document.getElementById(PROFILE_TABS_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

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

      {/* No consultation fee anywhere: member rates are private (legal advice, 2026-12-07).
          Visitors below 1024px get Request Consultation from the sticky MobileCtaBar, the
          availability note in the header and the firm website in the Contact tab, so this card
          isn't repeated under every tab. Members viewing their own profile keep it: it holds their
          availability controls. */}
      <Card
        padding="sm"
        className={`shadow-[0_2px_10px_rgba(0,0,0,0.06)] ${isOwnProfile ? '' : 'max-[1023px]:hidden'}`}
      >
        <div className={`${LABEL} mb-1`}>Consultations</div>
        <div className="mb-3 text-title font-semibold text-ink">
          {isOwnProfile ? 'Your availability' : `Work with ${firstName}`}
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
        <p className="mt-3 text-caption leading-relaxed text-ink-3">
          {isOwnProfile
            ? 'Your consultation rate stays private: clients agree scope and fees with you directly.'
            : engagementTermsNote(firstName)}
        </p>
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

      {/* What the profile holds, with the verified share of each, so a visitor can judge the depth of
          the record at a glance; each row opens its tab. Desktop only: on phones the sidebar stacks
          under the tabs, where these would repeat what's right above. */}
      {(summary.length > 0 || member.interviewVerified) && (
        <Card padding="sm" className="shadow-[0_2px_10px_rgba(0,0,0,0.06)] max-[1023px]:hidden">
          <div className={`${LABEL} mb-2`}>On this profile</div>
          <ul className="-mx-2 flex flex-col">
            {summary.map((row) => (
              <li key={row.key}>
                <button
                  type="button"
                  onClick={() => openTab(row.tab)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left text-sm text-ink-2 transition-colors hover:bg-bg-alt hover:text-ink"
                >
                  <span className="min-w-0">{row.label}</span>
                  {row.verified > 0 && (
                    <span className="flex flex-none items-center gap-1 text-caption font-medium text-accent">
                      <CheckIcon />
                      {row.verified} verified
                    </span>
                  )}
                </button>
              </li>
            ))}
            {member.interviewVerified && (
              <li className="flex items-center gap-1.5 px-2 py-2 text-sm text-ink-2">
                <span className="text-accent">
                  <CheckIcon />
                </span>
                Expertise checked in an AI interview
              </li>
            )}
          </ul>
        </Card>
      )}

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

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="flex-none">
      <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
