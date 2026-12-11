import { BadRequestException } from '@nestjs/common';
import type { BadgeIcon, BadgeKey, BadgeTone, PublicBadge } from '@shared/badges';

// The badge catalogue. Twin: apps/frontend/lib/members/badges.ts — keep the two in step.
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

/** Badges stored in member_profiles.badges — every badge except growxq_verified (is_verified). */
export const STORED_BADGE_KEYS: readonly BadgeKey[] = BADGES.map((b) => b.key).filter((k) => k !== 'growxq_verified');

/** Validates an admin-submitted badge list: known stored keys only, duplicates dropped, catalogue order. */
export function assertBadgeKeys(keys: readonly string[]): BadgeKey[] {
  for (const key of keys) {
    if (key === 'growxq_verified') {
      throw new BadRequestException({
        code: 'BADGE_INVALID',
        message: 'GrowXQ Verified is given through the profile verification, not the badge list.',
      });
    }
    if (!(STORED_BADGE_KEYS as readonly string[]).includes(key)) {
      throw new BadRequestException({ code: 'BADGE_INVALID', message: `Unknown badge: ${key}` });
    }
  }
  return STORED_BADGE_KEYS.filter((k) => keys.includes(k));
}

/** The badges a member shows: GrowXQ Verified first (when given), then the others in catalogue order. */
export function publicBadges(row: { is_verified: boolean; badges: readonly string[] | null }): PublicBadge[] {
  const stored = row.badges ?? [];
  return BADGES.filter((b) => (b.key === 'growxq_verified' ? row.is_verified : stored.includes(b.key))).map(
    ({ key, label, icon, tone }) => ({ key, label, icon, tone })
  );
}

/** The known stored keys a member holds, in catalogue order (unknown stored keys are ignored). */
export function storedBadgeKeys(stored: readonly string[] | null): BadgeKey[] {
  return STORED_BADGE_KEYS.filter((k) => (stored ?? []).includes(k));
}
