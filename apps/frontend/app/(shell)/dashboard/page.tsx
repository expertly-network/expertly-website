import { DashboardConsultations } from '@/components/dashboard/DashboardConsultations';
import { DashboardResources, DashboardPeerNetwork } from '@/components/dashboard/DashboardResources';
import { DashboardEvents } from '@/components/dashboard/DashboardEvents';
import Link from 'next/link';
import Image from 'next/image';
import { mustHotlink } from '@/lib/images';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session-claims';
import { homePathFor } from '@/lib/auth/roles';
import {
  getArticlesServer,
  getCategoriesServer,
  getEventsServer,
  getMembersServer,
  getMemberServer,
  getMyArticlesServer,
  getMyConsultationsServer,
  getMyMemberProfileServer,
  getReceivedConsultationsServer,
} from '@/lib/api/server';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHero } from '@/components/layout/PageHero';
import { Card } from '@/components/ui';
import { cache, Suspense, type ReactNode } from 'react';
import { MemberSection } from '@/components/dashboard/MemberSection';
import { InterviewEntryCard } from '@/components/interview/InterviewEntryCard';
import { DashboardArticles } from '@/components/dashboard/DashboardArticles';
import { DashboardHeroSearch } from '@/components/dashboard/DashboardHeroSearch';
import { computeCompletionPct } from '@/lib/members/completion';
import type { Profile } from '@/lib/auth/types';
import { formatDate } from '@/lib/dates';
import { MEMBER_TIER_LABEL } from '@/lib/members/format';
import { getLearningsServer, getPerksServer } from '@/lib/api/resources.server';
import { articlesList, articleWritePath } from '@/lib/routes';

export const metadata = { title: 'Dashboard — GrowXQ' };

// Each section is its own async Server Component behind a Suspense boundary, so the greeting renders
// at once and every panel streams in as its own request returns. Each one can fail independently,
// without disguising unavailable data as zero activity: a loader resolves to { ok: false } instead
// of throwing. The loaders are cache()d — the stats row and the panels share one request each.
type Loaded<T> = { ok: true; value: T } | { ok: false };

function settle<T>(promise: Promise<T>): Promise<Loaded<T>> {
  return promise.then(
    (value) => ({ ok: true as const, value }),
    () => ({ ok: false as const })
  );
}

const loadRequests = cache(() => settle(getReceivedConsultationsServer()));
const loadMyArticles = cache(() => settle(getMyArticlesServer()));
const loadProfile = cache(() =>
  settle(getMyMemberProfileServer().then((member) => (member ? getMemberServer(member.slug) : null)))
);
const loadNewestMembers = cache(() => settle(getMembersServer('?sort=newest&pageSize=5')));
const loadSentRequests = cache(() => settle(getMyConsultationsServer()));

function PanelSkeleton({ className = 'h-72' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-card bg-bg-alt ${className}`} />;
}

async function NewMembersPanel({ userId }: { userId: string }) {
  const newest = await loadNewestMembers();
  const newMembers = newest.ok ? newest.value.filter((m) => m.id !== userId).slice(0, 4) : [];
  return (
    <MemberSection
      title="New members"
      members={newMembers}
      joinDates={Object.fromEntries(newMembers.filter((m) => m.joinedAt).map((m) => [m.id, m.joinedAt!]))}
      error={!newest.ok ? 'New members are temporarily unavailable. Refresh to try again.' : undefined}
    />
  );
}

// ── Member dashboard (design/static_html/dashboard.html) ─────────────────────────────────────
// The prototype's layout with real data only. Its view-count "Reach", "Network expanded",
// monthly goals, Top contributors and Schedule need data the backend doesn't record (view
// tracking, Peer Connect, a leaderboard, booked consultation slots), so they're left out.

function TileIcon({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-6 w-6 items-center text-ink">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    </span>
  );
}

async function RoiPanel() {
  const [consultations, mine] = await Promise.all([loadRequests(), loadMyArticles()]);
  const requests = consultations.ok ? consultations.value : null;
  const own = mine.ok ? mine.value : null;
  const pending = requests?.filter((r) => r.status === 'pending').length;
  const completed = requests?.filter((r) => r.status === 'completed').length;
  const published = own?.filter((a) => a.status === 'published').length;
  const inReview = own?.filter((a) => a.status === 'pending_review').length;
  const drafts = own?.filter((a) => a.status === 'draft').length;
  const tiles: { value?: number; label: string; detail: string; href: string; icon: ReactNode }[] = [
    {
      value: requests?.length,
      label: 'Consultations received',
      detail: `${pending ?? 0} pending · ${completed ?? 0} completed`,
      href: '/consultations',
      icon: <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />,
    },
    {
      value: pending,
      label: 'Awaiting your reply',
      detail: pending ? 'Clients are waiting to hear back' : 'You’re all caught up',
      href: '/consultations',
      icon: (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      ),
    },
    {
      value: published,
      label: 'Articles written',
      detail: inReview ? `${inReview} in review` : 'Under your name, searchable',
      href: articlesList({ tab: 'mine' }),
      icon: (
        <>
          <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
        </>
      ),
    },
    {
      value: drafts,
      label: 'Drafts in progress',
      detail: drafts ? 'Finish one to publish it' : 'Start your next article',
      href: articlesList({ tab: 'mine' }),
      icon: <path d="M12 20h9M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />,
    },
  ];
  return (
    <section aria-label="Your ROI on GrowXQ">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-dash-title text-ink">Your ROI on GrowXQ</h2>
        <span className="text-caption text-ink-3">Your activity to date</span>
      </div>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4 xl:gap-5">
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className="min-w-0 rounded-panel bg-bg-alt p-4 shadow-panel transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] sm:p-5"
          >
            <TileIcon>{t.icon}</TileIcon>
            <p className="mt-4 text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink">{t.value ?? '—'}</p>
            <p className="mt-2 text-sm font-medium text-ink">{t.label}</p>
            <p className="mt-2 text-xs font-semibold text-ink-2">
              {t.value === undefined ? 'Temporarily unavailable' : t.detail}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

async function ArticlesSection() {
  const [latest, mine] = await Promise.all([settle(getArticlesServer({ pageSize: 3 })), loadMyArticles()]);
  return (
    <DashboardArticles
      latest={latest.ok ? latest.value.items : []}
      latestError={!latest.ok}
      mine={mine.ok ? [...mine.value].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)) : null}
    />
  );
}

async function RequestsPanel() {
  const [received, sent, members] = await Promise.all([loadRequests(), loadSentRequests(), loadNewestMembers()]);
  return (
    <DashboardConsultations
      received={received.ok ? received.value : null}
      sent={sent.ok ? sent.value : null}
      members={members.ok ? members.value : []}
    />
  );
}

const TIER_LABEL = { seasoned_professional: 'Seasoned', budding_entrepreneur: 'Budding' } as const;

async function ProfileCard({ user }: { user: Profile }) {
  const profile = await loadProfile();
  const member = profile.ok ? profile.value : null;
  const pct = member ? computeCompletionPct(member) : null;
  const ring = pct ?? 0;
  return (
    <Card padding="md" className="text-center">
      <p className="text-left text-mono-label text-ink-3">Profile</p>
      <Link href={member ? `/members/${member.slug}` : '#'} className="mx-auto mt-4 block w-fit">
        <span
          className="relative flex h-[88px] w-[88px] items-center justify-center rounded-full"
          style={{ background: `conic-gradient(var(--accent) ${ring * 3.6}deg, var(--line) 0deg)` }}
        >
          <span className="flex h-[80px] w-[80px] items-center justify-center overflow-hidden rounded-full border-4 border-bg-card bg-bg-alt text-lg font-medium text-ink">
            {member?.photoUrl ? (
              <Image
                src={member.photoUrl}
                unoptimized={mustHotlink(member.photoUrl)}
                alt={`${user.first_name} ${user.last_name}`}
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            ) : (
              <>
                {user.first_name.slice(0, 1)}
                {user.last_name.slice(0, 1)}
              </>
            )}
          </span>
          {pct !== null && (
            <span className="absolute -bottom-1 right-0 rounded-full border border-line bg-bg-card px-1.5 py-0.5 text-[10px] font-semibold text-accent-2">
              {pct}%
            </span>
          )}
        </span>
      </Link>
      <h2 className="mt-4 flex items-center justify-center gap-1.5 break-words text-title">
        {user.first_name} {user.last_name}
        {member?.isVerified && (
          <span
            aria-label="Verified"
            className="flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] text-bg"
          >
            ✓
          </span>
        )}
      </h2>
      {member ? (
        <>
          {(member.headline || member.firmName) && (
            <p className="mt-1.5 text-sm text-ink-3">
              {[member.headline, member.firmName].filter(Boolean).join(' · ')}
            </p>
          )}
          <p className="mt-2 text-sm text-ink-3">{[member.city, member.country].filter(Boolean).join(', ')}</p>
          <span className="mt-4 inline-flex rounded-full bg-bg-alt px-3 py-1 text-[11px] font-semibold text-ink-2">
            {TIER_LABEL[member.memberTier]} · {member.yearsOfExperience} yrs
          </span>
          {pct !== null && pct < 100 && (
            <Link
              href={`/members/${member.slug}`}
              className="mt-4 block text-sm font-medium text-accent hover:underline"
            >
              Complete your profile <span aria-hidden="true">→</span>
            </Link>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-3">
          {!profile.ok ? 'Your profile is temporarily unavailable.' : 'Your member profile is being prepared.'}
        </p>
      )}
    </Card>
  );
}

// The current membership year: the last anniversary of the start date up to the next one.
// The membership ends the day before that next anniversary: Dec 6, 2026 runs to Dec 5, 2027.
function membershipCycle(startIso: string, now = new Date()) {
  const start = new Date(startIso);
  let cycleStart = new Date(start);
  let years = 0;
  while (true) {
    const next = new Date(start);
    next.setFullYear(start.getFullYear() + years + 1);
    if (next > now) {
      const total = next.getTime() - cycleStart.getTime();
      const elapsed = Math.max(0, now.getTime() - cycleStart.getTime());
      const end = new Date(next);
      end.setDate(end.getDate() - 1);
      return {
        end,
        progress: Math.min(1, elapsed / total),
        daysLeft: Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000)),
      };
    }
    years += 1;
    cycleStart = next;
  }
}

async function MembershipCard() {
  const profile = await loadProfile();
  const member = profile.ok ? profile.value : null;
  const startIso = member?.joinedAt;
  const cycle = startIso ? membershipCycle(startIso) : null;
  return (
    <section className="rounded-card border border-accent/20 bg-accent/[0.05] p-5 sm:p-6" aria-label="Membership">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-title text-ink">Membership</h2>
        {member && (
          <span className="rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-[11px] font-semibold text-accent-2">
            {MEMBER_TIER_LABEL[member.memberTier]}
          </span>
        )}
      </div>
      {startIso && cycle ? (
        <>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div>
              <div className="text-caption text-ink-4">Start date</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">{formatDate(startIso)}</div>
            </div>
            <div>
              <div className="text-caption text-ink-4">End date</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">{formatDate(cycle.end)}</div>
            </div>
          </div>
          <div
            className="mt-5 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]"
            role="progressbar"
            aria-label="Current membership cycle"
            aria-valuenow={Math.round(cycle.progress * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-2 to-accent"
              style={{ width: `${cycle.progress * 100}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="text-ink-3">Current cycle</span>
            <span className="font-semibold text-accent-2">{cycle.daysLeft} days left</span>
          </div>
        </>
      ) : (
        <p className="mt-4 text-sm text-ink-3">
          {!profile.ok ? 'Membership details are temporarily unavailable.' : 'Your membership dates will appear here.'}
        </p>
      )}
    </section>
  );
}

async function MemberEventsPanel({ userId }: { userId: string }) {
  const [events, profile, categories] = await Promise.all([
    settle(getEventsServer()),
    loadProfile(),
    settle(getCategoriesServer()),
  ]);
  const member = profile.ok ? profile.value : null;
  return (
    <DashboardEvents
      userId={userId}
      initialEvents={events.ok ? events.value : []}
      initialError={!events.ok}
      categories={categories.ok ? categories.value : []}
      defaults={{
        country: member?.country ? [member.country] : [],
        location: member?.city ? [member.city] : [],
        sector: [...new Set(member?.services.map((s) => s.categoryId) || [])],
      }}
    />
  );
}

// dashboard.html's Reminders: each one leads with its number (days, requests, articles).
async function RemindersCard() {
  const [profile, consultations, mine] = await Promise.all([loadProfile(), loadRequests(), loadMyArticles()]);
  const member = profile.ok ? profile.value : null;
  const cycle = member?.joinedAt ? membershipCycle(member.joinedAt) : null;
  const pending = consultations.ok ? consultations.value.filter((r) => r.status === 'pending').length : 0;
  const drafts = mine.ok ? mine.value.filter((a) => a.status === 'draft') : [];
  const reminders: { value: number; unit: string; title: string; detail: string; href: string }[] = [];
  if (cycle && cycle.daysLeft <= 60) {
    reminders.push({
      value: cycle.daysLeft,
      unit: cycle.daysLeft === 1 ? 'Day' : 'Days',
      title: 'Until your membership ends',
      detail: formatDate(cycle.end),
      href: '/membership',
    });
  }
  if (pending) {
    reminders.push({
      value: pending,
      unit: pending === 1 ? 'Request' : 'Requests',
      title: 'Awaiting your reply',
      detail: 'Respond from your consultations page',
      href: '/consultations',
    });
  }
  if (drafts.length) {
    reminders.push({
      value: drafts.length,
      unit: drafts.length === 1 ? 'Article' : 'Articles',
      title: 'Still in draft',
      detail: `Finish “${drafts[0].title}”`,
      href: articleWritePath(drafts[0].id),
    });
  }
  return (
    <section className="relative overflow-hidden rounded-card bg-ink p-6 text-bg" aria-label="Reminders">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full"
        style={{ background: 'color-mix(in oklab, var(--accent) 18%, transparent)' }}
      />
      <h2 className="relative text-title text-bg">Reminders</h2>
      {reminders.length === 0 ? (
        <p className="relative mt-4 text-sm text-white/60">You’re all caught up.</p>
      ) : (
        <ul className="relative mt-3 divide-y divide-white/10">
          {reminders.map((r) => (
            <li key={r.title}>
              <Link href={r.href} className="group grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 py-4">
                <span>
                  <span className="block text-[32px] font-semibold leading-none tracking-[-0.02em] text-accent tabular-nums">
                    {r.value}
                  </span>
                  <span className="mt-1.5 block text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">
                    {r.unit}
                  </span>
                </span>
                <span className="min-w-0 pt-0.5">
                  <span className="block text-sm font-semibold text-bg group-hover:underline">{r.title}</span>
                  <span className="mt-1 block truncate text-xs text-white/55">{r.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function ResourcesSection() {
  const [learnings, perks] = await Promise.all([settle(getLearningsServer()), settle(getPerksServer())]);
  return <DashboardResources learnings={learnings.ok ? learnings.value : null} perks={perks.ok ? perks.value : null} />;
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login?returnTo=/dashboard');
  // The dashboard is for members only; clients land on the home page.
  if (user.role !== 'member') redirect(homePathFor(user.role));

  return (
    <div className="bg-bg-warm">
      <PageHero
        eyebrow="Member Portal"
        title={
          <>
            Hello, <span className="text-accent">{user.first_name || 'there'}.</span>
          </>
        }
        lede="Here's your practice at a glance - membership, contributions, and what needs your attention."
        search={<DashboardHeroSearch />}
      />
      <PageContainer className="py-10 sm:py-14">
        {/* Desktop: two columns, main | 320px, 32px apart (dashboard.html had 56px). Below xl the columns dissolve (display: contents)
            into one list, ordered by what a member needs first: who they are, their numbers, what
            to act on, then everything else. */}
        <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1fr)_320px] xl:gap-8">
          <div className="contents xl:block xl:min-w-0 xl:space-y-9">
            {/* Renders nothing once the interview is done (or for non-members); an action, so on
                phones it sits right after the member's numbers. */}
            <Suspense fallback={null}>
              <div className="min-w-0 max-xl:order-3 empty:hidden">
                <InterviewEntryCard />
              </div>
            </Suspense>
            <div className="min-w-0 max-xl:order-2">
              <Suspense fallback={<PanelSkeleton className="h-60" />}>
                <RoiPanel />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-5">
              <DashboardPeerNetwork />
            </div>
            <div className="min-w-0 max-xl:order-5">
              <Suspense fallback={<PanelSkeleton />}>
                <ArticlesSection />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-4">
              <Suspense fallback={<PanelSkeleton className="h-56" />}>
                <RequestsPanel />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-8">
              <Suspense fallback={<PanelSkeleton className="h-96" />}>
                <ResourcesSection />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-9">
              <Suspense fallback={<PanelSkeleton className="h-56" />}>
                <NewMembersPanel userId={user.id} />
              </Suspense>
            </div>
          </div>
          <aside
            className="contents xl:block xl:min-w-0 xl:space-y-6"
            aria-label="Your profile, membership and reminders"
          >
            <div className="min-w-0 max-xl:order-1">
              <Suspense fallback={<PanelSkeleton className="h-72" />}>
                <ProfileCard user={user} />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-6">
              <Suspense fallback={<PanelSkeleton className="h-48" />}>
                <MembershipCard />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-3">
              <Suspense fallback={<PanelSkeleton className="h-48" />}>
                <RemindersCard />
              </Suspense>
            </div>
            <div className="min-w-0 max-xl:order-7">
              <Suspense fallback={<PanelSkeleton className="h-48" />}>
                <MemberEventsPanel userId={user.id} />
              </Suspense>
            </div>
          </aside>
        </div>
      </PageContainer>
    </div>
  );
}
