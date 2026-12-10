import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSessionUser } from '@/lib/auth/session-claims';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHero } from '@/components/layout/PageHero';

export const metadata = {
  title: 'Admin — GrowXQ',
};

const ICON_PROPS = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className: 'shrink-0',
};

const APPLICATIONS_ICON = <path d="M12 2L3 6v6c0 5 3.8 8.5 9 10 5.2-1.5 9-5 9-10V6l-9-4zM9 12l2 2 4-4" />;
const EVENTS_ICON = <path d="M3 4a2 2 0 012-2h14a2 2 0 012 2v16a2 2 0 01-2 2H5a2 2 0 01-2-2V4zM16 2v4M8 2v4M3 10h18" />;
const ARTICLES_ICON = (
  <>
    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
    <polyline points="14,2 14,8 20,8" />
    <path d="M9 13l2 2 4-4" />
  </>
);

const MEMBER_EDITS_ICON = (
  <>
    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
    <circle cx="12" cy="7" r="4" />
    <path d="M16 3.5l1.5 1.5L21 1.5" />
  </>
);
// Same speech-bubble glyph as the sidebar's own Consultations entry.
const CONSULTATIONS_ICON = <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" />;

// Same star glyph as the write flow's "Write with AI" option.
const AI_GENERATIONS_ICON = (
  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
);

// Each destination is separately permission-gated by the backend.
const ADMIN_SECTIONS = [
  {
    href: '/admin/applications',
    icon: APPLICATIONS_ICON,
    title: 'Membership applications',
    description: 'Review, approve, or reject applications to become a vetted member.',
  },
  {
    href: '/admin/member-verification',
    icon: MEMBER_EDITS_ICON,
    title: 'Profile verification',
    description: 'Members’ profile edits go live at once — verify their entries, or ask for proof.',
  },
  {
    href: '/admin/articles',
    icon: ARTICLES_ICON,
    title: 'Review articles',
    description: 'Approve or reject articles submitted for editorial review.',
  },
  {
    href: '/admin/ai-generations',
    icon: AI_GENERATIONS_ICON,
    title: 'AI generations',
    description: 'See what each member gave GrowXQ AI when drafting an article, and what it wrote back.',
  },
  {
    href: '/admin/resources',
    icon: (
      <>
        <rect x="3" y="8" width="18" height="4" rx="1" />
        <path d="M5 12v9h14v-9M12 8v13M12 8H8a3 3 0 113-3l1 3zm0 0h4a3 3 0 10-3-3l-1 3z" />
      </>
    ),
    title: 'Perks & Learnings',
    description: 'Manage partner offers, videos, playlists and starter stacks.',
  },
  {
    href: '/admin/events',
    icon: EVENTS_ICON,
    title: 'Events',
    description: 'Add, edit, publish, and remove events on the community calendar.',
  },
  {
    href: '/admin/taxonomy',
    icon: (
      <>
        <rect x="3" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="10" width="7" height="5" rx="1" />
        <rect x="14" y="17" width="7" height="5" rx="1" />
        <path d="M6.5 8v4.5h7.5M6.5 12.5V19.5h7.5" />
      </>
    ),
    title: 'Service taxonomy',
    description: 'Add, rename, reorder or turn off service lines, categories and services.',
  },
  {
    href: '/admin/consultations',
    icon: CONSULTATIONS_ICON,
    title: 'Consultations',
    description: 'See every consultation request sent from a member’s profile, across every member.',
  },
];

// No design mockup exists for this hub; styled to match other admin pages.
export default async function AdminPage() {
  const profile = await getSessionUser();
  if (!profile) {
    redirect('/login?returnTo=/admin');
  }
  if (profile.role !== 'admin') {
    redirect('/');
  }

  return (
    <div>
      <PageHero
        eyebrow="Admin"
        title="Admin"
        lede="Manage membership applications, member profile edits, the events calendar, article submissions and AI drafts, and consultation requests."
      />
      <section className="py-12">
        <PageContainer>
          <div className="grid grid-cols-4 gap-5 max-[1200px]:grid-cols-2 max-[640px]:grid-cols-1">
            {ADMIN_SECTIONS.map((section) => (
              <Link
                key={section.href}
                href={section.href}
                className="group block rounded-card border border-line bg-bg-card p-6 shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition-all duration-150 hover:-translate-y-1 hover:border-accent hover:shadow-[0_16px_32px_-18px_rgba(0,0,0,0.22)] active:translate-y-0 active:shadow-[0_2px_6px_-2px_rgba(0,0,0,0.15)] active:duration-75"
              >
                <svg
                  {...ICON_PROPS}
                  className="shrink-0 text-ink-2 transition-[transform,color] duration-150 group-hover:scale-110 group-hover:text-accent"
                >
                  {section.icon}
                </svg>
                <h2 className="mt-4 text-title text-ink">{section.title}</h2>
                <p className="mt-1.5 text-sm text-ink-3">{section.description}</p>
              </Link>
            ))}
          </div>
        </PageContainer>
      </section>
    </div>
  );
}
