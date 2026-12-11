import type { BadgeIcon, BadgeKey, BadgeTone, PublicBadge } from '@shared/badges';

// The badge catalogue. Twin of apps/backend/src/members/badges.ts — keep the two in step
// (packages/shared-types/badges.ts explains why it lives twice). The API sends each member's badges
// with their label/icon/tone already resolved; this copy is for the admin's badge picker.

export interface BadgeDefinition {
  key: BadgeKey;
  label: string;
  description: string;
  icon: BadgeIcon;
  tone: BadgeTone;
}

export const BADGES: readonly BadgeDefinition[] = [
  {
    key: 'growxq_verified',
    label: 'GrowXQ Verified',
    description: 'Every entry on the profile has been checked by the GrowXQ team.',
    icon: 'shield-check',
    tone: 'accent',
  },
  {
    key: 'founding_member',
    label: 'Founding Member',
    description: 'Joined GrowXQ in its founding cohort.',
    icon: 'gem',
    tone: 'accent',
  },
  {
    key: 'top_contributor',
    label: 'Top Contributor',
    description: 'Regularly publishes articles the community reads.',
    icon: 'pen',
    tone: 'blue',
  },
  { key: 'speaker', label: 'Speaker', description: 'Has spoken at GrowXQ events.', icon: 'mic', tone: 'neutral' },
  { key: 'mentor', label: 'Mentor', description: 'Mentors other members.', icon: 'compass', tone: 'neutral' },
  {
    key: 'top_rated',
    label: 'Top Rated',
    description: 'Consistently highly rated by clients after consultations.',
    icon: 'star',
    tone: 'gold',
  },
];

/** Every badge an admin toggles in the badge list (GrowXQ Verified is the profile verification). */
export const STORED_BADGES = BADGES.filter((b) => b.key !== 'growxq_verified');

export function badgeLabel(key: BadgeKey): string {
  return BADGES.find((b) => b.key === key)?.label ?? key;
}

/**
 * The badges shown as chips (profile, cards, PDF): everything except GrowXQ Verified, which is the
 * tick on the photo and shows only once the whole profile is verified (lib/members/fully-verified.ts).
 */
export function displayBadges(badges: PublicBadge[] | undefined): PublicBadge[] {
  return (badges ?? []).filter((b) => b.key !== 'growxq_verified');
}
