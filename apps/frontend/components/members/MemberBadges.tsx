import type { BadgeIcon, BadgeTone, PublicBadge } from '@shared/badges';
import { displayBadges } from '@/lib/members/badges';

// A member's badges (Founding Member, Speaker, Mentor …) as small chips — on the profile header,
// directory cards and (as text) the profile PDF. GrowXQ Verified is left out here: it is the tick on
// the photo, shown only once the whole profile is verified (lib/members/fully-verified.ts).

const TONE: Record<BadgeTone, string> = {
  accent:
    'border-[color-mix(in_oklab,var(--accent)_25%,transparent)] bg-[color-mix(in_oklab,var(--accent)_8%,transparent)] text-[color-mix(in_oklab,var(--accent)_75%,black)]',
  gold: 'border-warn-line bg-warn-soft text-warn',
  blue: 'border-sky-200 bg-sky-50 text-sky-700',
  neutral: 'border-line bg-bg-alt text-ink-2',
};

const ICON: Record<BadgeIcon, string> = {
  'shield-check': 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM9 12l2 2 4-4',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  gem: 'M6 3h12l4 6-10 12L2 9l4-6zM2 9h20M12 21L8 9l4-6 4 6-4 12',
  pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z',
  mic: 'M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v3',
  compass: 'M12 21a9 9 0 100-18 9 9 0 000 18zM16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z',
  star: 'M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2z',
};

export function MemberBadges({
  badges,
  size = 'md',
  className = '',
}: {
  badges: PublicBadge[] | undefined;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const shown = displayBadges(badges);
  if (shown.length === 0) return null;
  return (
    <ul aria-label="Badges" className={`flex flex-wrap gap-1.5 ${className}`.trim()}>
      {shown.map((b) => (
        <li
          key={b.key}
          className={`inline-flex items-center gap-1 rounded-full border font-semibold ${TONE[b.tone]} ${
            size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-[3px] text-xs'
          }`}
        >
          <svg
            width={size === 'sm' ? 11 : 12}
            height={size === 'sm' ? 11 : 12}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <path d={ICON[b.icon]} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {b.label}
        </li>
      ))}
    </ul>
  );
}
