import { MembershipTierSection } from '@/components/membership/MembershipTierSection';
import type { ReactNode } from 'react';
import { getSessionUser } from '@/lib/auth/session-claims';
import { canApplyForMembership } from '@/lib/auth/roles';
import { isGrowXqLaunchMode } from '@/lib/env';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button, Eyebrow } from '@/components/ui';
import {
  ArticleMock,
  DealsMock,
  PeersMock,
  SearchMock,
  TalentMock,
  TechMock,
} from '@/components/membership/BenefitMocks';
import { BenefitChannels } from '@/components/membership/BenefitChannels';
import {
  FROM_PRICE_LABEL,
  MONTHLY_PRICE,
  YEARLY_PRICE,
  YEARLY_PRICE_PER_MONTH,
  YEARLY_SAVING_PERCENT,
} from '@/lib/membership/pricing';
import { VERTICALS, type Channel, type Vertical } from '@/components/home/verticals-data';

export const metadata = {
  title: 'Membership benefits — GrowXQ',
  description:
    'One flat membership fee for AI tools and training, reach to new clients, a vetted global network and curated tools, with zero commission on any work you win.',
  alternates: { canonical: '/membership' },
};

// Layout follows design/static_html/membership.html. The six benefits are the homepage's member
// benefits (components/home/verticals-data.ts): their channels and asides come from there, so the two
// pages can't drift; headline, copy and stats here are membership-specific. Nothing states a number
// or a feature that isn't true — anything not built yet is marked soon.

const INCLUDED = [
  'Verified profile in the member directory',
  'Consultation requests direct to you',
  'Article publishing in the Library',
  'AI learnings and GrowXQ Specials',
  'Curated tools, some at better prices',
  'Events calendar, worldwide',
];

type Benefit = {
  /** Title of the matching homepage benefit in VERTICALS. */
  vertical: string;
  title: ReactNode;
  body: string;
  stats: [string, string][];
  mock: ReactNode;
  /** Channels added on this page only (not yet on the homepage dial). */
  extraChannels?: Channel[];
  soon?: boolean;
};

const BENEFITS: Benefit[] = [
  {
    vertical: 'Technology',
    title: (
      <>
        Let AI take
        <br />
        the routine work.
      </>
    ),
    body: 'AI built around your practice area, not generic prompts. Short videos, recorded sessions and GrowXQ Specials show you how to automate the routine parts of your day, so each lesson saves time you can feel. Webinars and a hands-on AI infrastructure to test tools before you commit are on the way.',
    stats: [
      ['Practice-specific', 'Lessons by practice area'],
      ['Short', 'Videos you can fit in'],
    ],
    mock: <TechMock />,
  },
  {
    vertical: 'Reach and visibility',
    title: (
      <>
        Stop chasing leads.
        <br />
        Start choosing them.
      </>
    ),
    body: 'When a client searches for your specialisation, your verified profile shows up, in the member directory and in AI search. Your articles and client testimonials show them how you work before they reach out. No bidding, no agency cut, no cold outreach. Soon, a short AI interview will deepen your profile so it reflects what you actually do.',
    stats: [
      ['$0', 'Commission charged'],
      ['100%', 'Fees kept by you'],
      ['Direct', 'Client-to-you contact'],
    ],
    mock: <SearchMock />,
    extraChannels: [{ name: 'AI interview', soon: true }],
  },
  {
    vertical: 'Networking',
    title: (
      <>
        Referrals across borders,
        <br />
        from peers who get it.
      </>
    ),
    body: 'Grow your network beyond the four walls of your own firm, with professionals who share your standards and understand where your expertise fits. Get work referred across borders, and when you want a sounding board, ideate with people in your focus area.',
    stats: [
      ['Verified', 'Every single member'],
      ['Cross-border', 'Referrals'],
    ],
    mock: <PeersMock />,
  },
  {
    vertical: 'Learning',
    title: (
      <>
        Stay ahead without
        <br />
        losing billable hours.
      </>
    ),
    body: 'Rule changes, new approaches and what peers are seeing, through articles, practitioner-led webinars, podcasts and a newsletter that brings what matters to your inbox. Built around the work you already do, so it fits alongside client work rather than competing with it.',
    stats: [
      ['Practitioner-led', 'Written by members'],
      ['Inbox', 'Newsletter'],
    ],
    mock: <ArticleMock />,
  },
  {
    vertical: 'Curated tools',
    title: (
      <>
        Deals on the tools
        <br />
        your practice runs on.
      </>
    ),
    body: 'Tools hand-picked for your practice, some at better prices than you would get alone, each chosen to make your day-to-day work faster. Every vendor relationship is disclosed, so you can judge each tool on its merits.',
    stats: [
      ['Hand-picked', 'For your practice'],
      ['Disclosed', 'Every vendor relationship'],
    ],
    mock: <DealsMock />,
  },
  {
    vertical: 'Talent',
    title: (
      <>
        The right people,
        <br />
        ready from day one.
      </>
    ),
    body: 'Finding people who already understand the work is one of the hardest problems in practice today. We are working to bridge that gap, so from filing season to a large transaction you get support that is useful from the first day, not after weeks of onboarding.',
    stats: [['Peak', 'Capacity when you need it']],
    mock: <TalentMock />,
    soon: true,
  },
];

const STEPS: [string, string, string][] = [
  [
    'Apply',
    'Import your LinkedIn profile, then add your services and rates. Takes less than 5 minutes.',
    'Under 5 min',
  ],
  [
    'Verify',
    'Our team checks your credentials and experience, and takes feedback from fellow professionals.',
    '5–7 business days',
  ],
  [
    'Onboard',
    'Your verified profile goes live. Publish your first article, with team support throughout.',
    'Once approved',
  ],
  [
    'Grow',
    'Clients discover you via AI search, direct browsing, or your articles. Every enquiry comes straight to you.',
    'From day one',
  ],
];

const CHECKS: { title: string; body: string; icon: ReactNode }[] = [
  {
    title: 'Fact check',
    body: 'Every key fact you submit is verified. Whether it is about you, key engagements & clients, testimonials or awards & recognitions, it shall be verified by our GrowXQ team.',
    icon: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M9 12l2 2 4-4" />
      </>
    ),
  },
  {
    title: 'Professional history',
    body: 'LinkedIn history and submitted work experience are cross-checked for consistency before a profile is approved.',
    icon: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 15h4" />
      </>
    ),
  },
  {
    title: 'Peer feedback',
    body: 'We take feedback from fellow professionals on every application, regardless of seniority.',
    icon: (
      <>
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
      </>
    ),
  },
  {
    title: 'Periodical fact check',
    body: 'Verification isn’t one time exercise - facts & conduct are reviewed on an ongoing basis to keep the badge meaningful.',
    icon: (
      <>
        <path d="M23 4v6h-6M1 20v-6h6" />
        <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />
      </>
    ),
  },
];

function verticalFor(title: string): Vertical {
  const v = VERTICALS.find((x) => x.title === title);
  if (!v) throw new Error(`Membership benefit "${title}" has no matching homepage benefit in VERTICALS`);
  return v;
}

function Arrow() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

function CheckDot({ dark = false }: { dark?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full text-[10px] font-bold ${dark ? 'bg-accent/20 text-accent' : 'border border-accent/40 bg-neon text-accent-2'}`}
    >
      ✓
    </span>
  );
}

function SoonBadge() {
  return (
    <span className="mb-4 inline-flex rounded-full border border-accent/30 bg-neon px-2.5 py-1 text-[11px] font-semibold text-accent-2">
      Coming soon
    </span>
  );
}

export default async function MembershipPage() {
  const user = await getSessionUser();
  const showApply = canApplyForMembership(user);
  const launchMode = isGrowXqLaunchMode();

  return (
    <div>
      {/* 1 · Hero */}
      <section className="relative overflow-hidden border-b border-line py-20 max-[640px]:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-40 -top-40 h-[560px] w-[560px] rounded-full"
          style={{ background: 'radial-gradient(circle, var(--neon) 0%, transparent 70%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:linear-gradient(var(--line)_1px,transparent_1px),linear-gradient(90deg,var(--line)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_30%_0%,black,transparent_60%)]"
        />
        <PageContainer className="relative grid items-center gap-12 lg:grid-cols-[1fr_440px]">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-neon px-3 py-1.5 text-xs font-semibold text-accent-2">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
              GrowXQ Membership
            </span>
            <h1 className="font-brand mt-5 text-balance text-headline text-ink">
              Everything you need to grow your practice,{' '}
              <span className="text-accent">without ever giving up a cut</span> of what you earn.
            </h1>
            <p className="mt-5 max-w-[560px] text-lede text-ink-3">
              A single flat membership fee unlocks AI tools and training, reach to new clients, a vetted global network
              and curated tools, with zero commission on any work you win.
            </p>
            {showApply && (
              <Button href="/apply" className="mt-8">
                Apply for membership
                <Arrow />
              </Button>
            )}
          </div>

          <div className="w-full overflow-hidden rounded-card border border-line bg-bg-card shadow-[0_24px_60px_-30px_rgba(11,11,12,0.25)] ring-8 ring-bg-alt">
            <div className="border-b border-line px-6 py-5">
              <div className="text-mono-label text-ink-2">Included in every plan</div>
              <div className="mt-1 text-caption text-ink-3">Full access from day one</div>
            </div>
            <ul className="divide-y divide-line">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-center gap-3 px-6 py-3.5 text-sm text-ink-2">
                  <CheckDot />
                  {item}
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-4 bg-ink px-6 py-5">
              <div>
                <div className="text-title font-semibold text-bg">
                  {launchMode ? 'First year complimentary' : FROM_PRICE_LABEL}
                </div>
                <div className="mt-0.5 text-caption text-white/50">
                  {launchMode ? 'With a valid launch code' : 'Billed yearly · No commission ever'}
                </div>
              </div>
              {showApply && (
                <Button href="/apply" variant="ghost-dark" size="sm" className="!border-0 !px-2 text-bg-card">
                  Apply
                  <Arrow />
                </Button>
              )}
            </div>
          </div>
        </PageContainer>
      </section>

      {/* 2 · Pull quote */}
      <section className="relative overflow-hidden bg-ink py-20 max-[640px]:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, color-mix(in oklab, var(--accent) 14%, transparent) 0%, transparent 65%)',
          }}
        />
        <PageContainer className="relative flex flex-col items-center text-center">
          <span aria-hidden="true" className="h-0.5 w-12 rounded-full bg-accent" />
          <p className="font-brand mt-7 max-w-[760px] text-balance text-section-title italic text-bg-card">
            “One new client from GrowXQ can pay for years of membership.”
          </p>
        </PageContainer>
      </section>

      {/* 3 · Benefits — text left / panel right, alternating */}
      {BENEFITS.map((b, i) => {
        const v = verticalFor(b.vertical);
        const channels = [...(v.channels ?? []), ...(b.extraChannels ?? [])];
        const reversed = i % 2 === 1;
        // Warm-grey band on the unreversed rows; the last row stays white so it doesn't merge into the tier band below.
        const tinted = !reversed;
        return (
          <section
            key={b.vertical}
            className={`border-b border-line py-20 max-[640px]:py-14 ${tinted ? 'bg-bg-alt' : ''}`}
          >
            <PageContainer className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-[72px]">
              <div className={`min-w-0 ${reversed ? 'lg:order-2' : ''}`}>
                {b.soon && <SoonBadge />}
                <div>
                  <Eyebrow>
                    {String(i + 1).padStart(2, '0')} · {v.title}
                  </Eyebrow>
                </div>
                <h2 className="font-brand mt-4 text-section-title text-ink">{b.title}</h2>
                <p className="mt-4 max-w-[480px] text-lede text-ink-3">{b.body}</p>
                <dl className="mt-8 flex flex-wrap gap-x-9 gap-y-5 border-t border-line pt-7">
                  {b.stats.map(([value, label]) => (
                    <div key={label} className="flex flex-col-reverse gap-1">
                      <dt className="text-caption text-ink-3">{label}</dt>
                      <dd className="text-stat font-semibold leading-none text-ink">{value}</dd>
                    </div>
                  ))}
                </dl>
                {channels.length > 0 && <BenefitChannels channels={channels} />}
                {v.aside && (
                  <p className="mt-5 text-sm text-ink-3">
                    {v.aside.text}{' '}
                    <a href={v.aside.href} className="whitespace-nowrap text-accent underline-offset-4 hover:underline">
                      {v.aside.linkLabel} →
                    </a>
                  </p>
                )}
              </div>
              <div
                className={`min-w-0 rounded-[28px] p-8 max-[640px]:p-4 ${tinted ? 'border border-line bg-bg-card' : 'bg-bg-alt'} ${reversed ? 'lg:order-1' : ''}`}
              >
                {b.mock}
              </div>
            </PageContainer>
          </section>
        );
      })}

      <MembershipTierSection />

      {/* 4 · Return on investment */}
      <section className="relative overflow-hidden bg-ink py-20 max-[640px]:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-32 h-[520px] w-[520px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, color-mix(in oklab, var(--accent) 14%, transparent) 0%, transparent 65%)',
          }}
        />
        <PageContainer className="relative grid items-center gap-12 lg:grid-cols-2">
          <div>
            <Eyebrow dark>Return on Investment</Eyebrow>
            <h2 className="font-brand mt-5 text-section-title text-bg-card">
              Pays for itself in <span className="text-accent">a single consultation.</span>
            </h2>
            <p className="mt-5 max-w-[500px] text-lede text-white/55">
              The membership fee is a fraction of what you bill in one hour. One new client, introduced through the
              platform, who&apos;d never have found you otherwise, and the membership has already paid for itself. No
              commission. No hidden fees. Just one flat fee.
            </p>
          </div>

          <div className="relative rounded-card border border-accent/40 bg-white/[0.04] p-8 shadow-[0_0_60px_-20px_var(--accent)] max-[640px]:p-6">
            <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[11px] font-semibold text-bg">
              <span className="h-1.5 w-1.5 rounded-full bg-bg" />
              {launchMode ? 'Launch offer' : 'Best value · one client pays it off'}
            </span>
            <div className="text-mono-label text-white/50">GrowXQ Membership · All Professionals</div>
            {launchMode && (
              <p className="mt-3 text-sm text-white/75">
                Your first year is complimentary with a valid launch code. Standard pricing is shown below.
              </p>
            )}
            {/* Yearly leads (the better deal); monthly is the smaller line underneath. */}
            <div className="mt-4 flex flex-wrap items-baseline gap-x-1.5 gap-y-2">
              <span className="text-[44px] font-semibold leading-none tracking-[-0.03em] text-bg-card">
                ${YEARLY_PRICE_PER_MONTH}
              </span>
              <span className="text-sm text-white/50">/month, billed ${YEARLY_PRICE} yearly</span>
              <span className="ml-1 rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                Save {YEARLY_SAVING_PERCENT}%
              </span>
            </div>
            <p className="mt-2 text-sm text-white/50">or ${MONTHLY_PRICE}/month, billed monthly</p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-y border-white/10 py-5 text-sm text-white/75">
              {['Zero commission, ever', 'Full access from day one'].map((perk) => (
                <span key={perk} className="flex items-center gap-2">
                  <CheckDot dark />
                  {perk}
                </span>
              ))}
            </div>
            {showApply && (
              <div className="mt-6 flex justify-end max-[640px]:justify-stretch">
                <Button href="/apply" variant="secondary-dark" className="max-[640px]:w-full">
                  Apply for membership
                  <Arrow />
                </Button>
              </div>
            )}
          </div>
        </PageContainer>
      </section>

      {/* 5 · How to join */}
      <section className="py-20 max-[640px]:py-14">
        <PageContainer>
          <Eyebrow>How to join</Eyebrow>
          <h2 className="font-brand mt-4 text-section-title text-ink">
            Joining is simple. <span className="text-accent">Here&apos;s exactly how it works.</span>
          </h2>
          <ol className="relative mt-12 grid gap-8 rounded-card border border-line bg-bg-card p-10 max-[640px]:p-6 lg:grid-cols-4 lg:gap-6">
            <span
              aria-hidden="true"
              className="absolute left-[12.5%] right-[12.5%] top-[62px] hidden h-px bg-gradient-to-r from-line-2 via-accent/50 to-accent lg:block"
            />
            {STEPS.map(([title, body, time], i) => {
              const last = i === STEPS.length - 1;
              return (
                <li key={title} className="relative flex gap-4 lg:flex-col lg:items-center lg:text-center">
                  <span
                    className={`flex h-11 w-11 flex-none items-center justify-center rounded-full border bg-bg-card text-sm font-semibold ${last ? 'border-accent text-accent ring-4 ring-neon' : 'border-line-2 text-ink'}`}
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="lg:mt-4">
                    <h3 className="text-title text-ink">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-3">{body}</p>
                    <span className="mt-3 inline-flex rounded-full border border-accent/30 bg-neon px-2.5 py-1 text-[11px] font-semibold text-accent-2">
                      {time}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </PageContainer>
      </section>

      {/* 6 · Verification standard */}
      <section className="border-y border-line bg-bg-alt py-20 max-[640px]:py-14">
        <PageContainer>
          <Eyebrow>Why members trust the badge</Eyebrow>
          <h2 className="font-brand mt-4 text-section-title text-ink">
            One verification standard. <span className="text-accent">No exceptions.</span>
          </h2>
          <p className="mt-4 max-w-[640px] text-lede text-ink-2">
            Every profile on GrowXQ carries the same &quot;Verified&quot; badge, backed by the same four checks - so
            clients know exactly what it means before they ever send a consultation request.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CHECKS.map((c) => (
              <div key={c.title} className="rounded-card border border-line bg-bg-card p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-neon text-accent-2">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {c.icon}
                  </svg>
                </span>
                <h3 className="mt-6 text-title text-ink">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-3">{c.body}</p>
              </div>
            ))}
          </div>
        </PageContainer>
      </section>

      {/* 7 · CTA */}
      {showApply && (
        <section className="py-20 max-[640px]:py-14">
          <PageContainer>
            <div className="relative overflow-hidden rounded-card bg-ink px-14 py-24 max-lg:py-16 max-[640px]:px-6 max-[640px]:py-10">
              {/* Faint grid, with a soft green glow from the top left (Roshan's end-CTA mock-up). */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, color-mix(in oklab, var(--bg) 5%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--bg) 5%, transparent) 1px, transparent 1px)',
                  backgroundSize: '64px 64px',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(60% 90% at 20% 0%, color-mix(in oklab, var(--accent) 22%, transparent), transparent 70%)',
                }}
              />
              <div className="relative flex flex-col items-start gap-10 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="font-brand text-section-title text-bg-card">
                    <span className="text-accent">Build</span> the next stage of your practice.
                    <span className="block text-white/55">Applications reviewed in five business days.</span>
                  </h2>
                  <ul className="mt-6 flex flex-wrap gap-x-8 gap-y-2 text-sm text-white/65">
                    {['Apply in under 5 minutes', 'Live profile in about two weeks', 'Zero commission'].map((t) => (
                      <li key={t} className="flex items-center gap-1.5">
                        <span aria-hidden="true">✓</span>
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <Button
                  href="/apply"
                  variant="secondary-dark"
                  className="flex-none max-[640px]:w-full sm:min-h-[56px] sm:px-10 sm:text-base"
                >
                  Apply for membership
                  <Arrow />
                </Button>
              </div>
            </div>
          </PageContainer>
        </section>
      )}
    </div>
  );
}
