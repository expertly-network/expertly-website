import Image from 'next/image';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui';
import type { Profile } from '@/lib/auth/types';
import type { ReactNode } from 'react';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { SignInButton, SignInLink } from '@/components/auth/SignInLink';
import { LIBRARY_PATH, TECHNOLOGY_PATH, TOOLS_PATH } from '@/lib/routes';
import { mustHotlink } from '@/lib/images';
import { SidebarNavLink, type SidebarVariant } from '@/components/layout/SidebarNavLink';

// Library: three books on a shelf, two upright and one leaning.
const LIBRARY_ICON = (
  <>
    <rect x="2.5" y="3.5" width="5" height="17" rx="1" />
    <rect x="9" y="6" width="5" height="14.5" rx="1" />
    <rect x="16.25" y="5.5" width="4.5" height="15" rx="1" transform="rotate(-15 18.5 13)" />
    <path d="M2.5 8h5M9 10h5" />
  </>
);
const EVENTS_ICON = <path d="M3 4a2 2 0 012-2h14a2 2 0 012 2v16a2 2 0 01-2 2H5a2 2 0 01-2-2V4zM16 2v4M8 2v4M3 10h18" />;
// Two people — the member directory.
const MEMBERS_ICON = (
  <>
    <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
  </>
);
const ADMIN_ICON = <path d="M12 2L3 6v6c0 5 3.8 8.5 9 10 5.2-1.5 9-5 9-10V6l-9-4zM9 12l2 2 4-4" />;
const CONSULTATIONS_ICON = <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" />;
const DASHBOARD_ICON = (
  <>
    <rect x="3" y="3" width="7" height="7" />
    <rect x="14" y="3" width="7" height="7" />
    <rect x="3" y="14" width="7" height="7" />
    <rect x="14" y="14" width="7" height="7" />
  </>
);
// Chip — the Technology section.
const TECHNOLOGY_ICON = (
  <>
    <rect x="5" y="5" width="14" height="14" rx="2" />
    <rect x="9" y="9" width="6" height="6" rx="1" />
    <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
  </>
);
// Star-in-badge — the public "what membership includes" page.
const BENEFITS_ICON = <path d="M12 2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.5L12 16.8 6.1 20l1.3-6.5L2.5 8.9l6.6-.8L12 2z" />;
// Wrench — the Tools section.
const TOOLS_ICON = (
  <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
);

// Six content sections, in this order, for everyone — logged out, client, member and admin:
// Members, Consultations, Technology, Library, Events, Tools. Consultations is a protected
// route, so a logged-out visitor is sent to sign in. Role-only extras (a member's Dashboard, an
// admin's Admin) sit below a divider. Membership Benefits, also shown to everyone, is pinned to
// the bottom in the accent green, apart from the sections you browse.
export function SidebarNav({ user, variant = 'full' }: { user: Profile | null; variant?: SidebarVariant }) {
  const iconProps = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'shrink-0 opacity-80',
    'aria-hidden': true,
  };
  const icon = (paths: ReactNode) => <svg {...iconProps}>{paths}</svg>;

  return (
    <nav className="flex flex-1 flex-col gap-1 px-2 pt-2">
      <SidebarNavLink href="/members" icon={icon(MEMBERS_ICON)} label="Members" variant={variant} />
      <SidebarNavLink href="/consultations" icon={icon(CONSULTATIONS_ICON)} label="Consultations" variant={variant} />
      <SidebarNavLink href={TECHNOLOGY_PATH} icon={icon(TECHNOLOGY_ICON)} label="Technology" variant={variant} />
      <SidebarNavLink href={LIBRARY_PATH} icon={icon(LIBRARY_ICON)} label="Library" variant={variant} />
      <SidebarNavLink href="/events" icon={icon(EVENTS_ICON)} label="Events" variant={variant} />
      <SidebarNavLink href={TOOLS_PATH} icon={icon(TOOLS_ICON)} label="Tools" variant={variant} />

      {user?.role === 'member' && (
        <>
          <div className="my-1 h-px bg-white/10" />
          <SidebarNavLink href="/dashboard" icon={icon(DASHBOARD_ICON)} label="Dashboard" variant={variant} />
        </>
      )}

      {user?.role === 'admin' && (
        <>
          <div className="my-1 h-px bg-white/10" />
          <SidebarNavLink href="/admin" icon={icon(ADMIN_ICON)} label="Admin" variant={variant} />
        </>
      )}

      <div className="mt-auto pb-2 pt-4">
        <SidebarNavLink
          href="/membership"
          icon={icon(BENEFITS_ICON)}
          label="Membership Benefits"
          variant={variant}
          tone="accent"
        />
      </div>
    </nav>
  );
}

const SIGN_IN_SVG = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4" />
    <polyline points="10 17 15 12 10 7" />
    <line x1="15" y1="12" x2="3" y2="12" />
  </svg>
);

export function SidebarFooter({
  user,
  photoUrl = null,
  variant = 'full',
}: {
  user: Profile | null;
  photoUrl?: string | null;
  variant?: SidebarVariant;
}) {
  if (!user) {
    const buttons = (
      <div className="flex flex-col gap-2">
        <Button href="/apply" size="sm" fullWidth>
          Apply Now
        </Button>
        <SignInButton variant="ghost" size="sm" fullWidth className="text-white/80 hover:bg-white/10 hover:text-white">
          Sign In
        </SignInButton>
      </div>
    );

    if (variant === 'full') {
      return <div className="border-t border-white/10 px-3 pb-4 pt-4">{buttons}</div>;
    }

    return (
      <div className="border-t border-white/10 px-2 pb-4 pt-4">
        <div className="flex justify-center group-hover:hidden">
          <SignInLink
            aria-label="Sign in"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            {SIGN_IN_SVG}
          </SignInLink>
        </div>
        <div className="hidden group-hover:block">{buttons}</div>
      </div>
    );
  }

  const name = `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim() || user.email;
  const initials = `${user.first_name?.[0] ?? ''}${user.last_name?.[0] ?? ''}`.toUpperCase() || '?';
  // Only shown for a client who hasn't applied for membership yet.
  const showApplyNow = user.role === 'client';
  // Where the account row leads: a member's own public profile, an admin's console. A client has
  // no account page yet, so for them the row only shows who is signed in.
  const accountHref = user.role === 'member' ? '/members/me' : user.role === 'admin' ? '/admin' : null;

  const avatar = <AccountAvatar photoUrl={photoUrl} initials={initials} />;
  const identity = (
    <>
      {avatar}
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-white/90">{name}</span>
        <span className="text-xs text-white/40">{ROLE_LABEL[user.role]}</span>
      </span>
    </>
  );
  const rowClasses = 'flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5';
  const fullInfo = (
    <div className="flex flex-col gap-3">
      {showApplyNow && (
        <Button href="/apply" size="sm" fullWidth>
          Apply Now
        </Button>
      )}
      <div className="flex items-center gap-1">
        {accountHref ? (
          <Link href={accountHref} className={`${rowClasses} transition-colors hover:bg-white/[0.06]`}>
            {identity}
          </Link>
        ) : (
          <div className={rowClasses}>{identity}</div>
        )}
        <SignOutButton />
      </div>
    </div>
  );

  if (variant === 'full') {
    return <div className="border-t border-white/10 px-2 py-3">{fullInfo}</div>;
  }

  return (
    <div className="border-t border-white/10 px-2 py-3">
      <div className="flex justify-center py-1.5 group-hover:hidden">{avatar}</div>
      <div className="hidden group-hover:block">{fullInfo}</div>
    </div>
  );
}

const ROLE_LABEL: Record<Profile['role'], string> = { member: 'Member', admin: 'Admin', client: 'User' };

// The signed-in person's photo, or their initials on a soft circle when there is none.
function AccountAvatar({ photoUrl, initials }: { photoUrl: string | null; initials: string }) {
  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        unoptimized={mustHotlink(photoUrl)}
        alt=""
        width={32}
        height={32}
        className="h-8 w-8 flex-none rounded-full object-cover ring-1 ring-white/15"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white ring-1 ring-white/15"
    >
      {initials}
    </span>
  );
}

// Collapsed icon rail that expands to a floating overlay on hover.
export function Sidebar({ user, photoUrl = null }: { user: Profile | null; photoUrl?: string | null }) {
  return (
    <aside className="group fixed inset-y-0 left-0 z-30 flex w-14 flex-col overflow-x-hidden overflow-y-auto bg-ink transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:w-64 hover:shadow-[6px_0_32px_rgba(0,0,0,0.28)] max-[1023px]:hidden">
      <div className="flex items-center justify-center px-2 py-5 group-hover:justify-start group-hover:px-4">
        <Logo variant="sidebar" collapsible />
      </div>
      <SidebarNav user={user} variant="rail" />
      <SidebarFooter user={user} photoUrl={photoUrl} variant="rail" />
    </aside>
  );
}
